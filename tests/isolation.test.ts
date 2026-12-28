// Proves, against a real PostgreSQL, that the database itself keeps people apart.
// Needs TEST_DATABASE_URL (the owner) from scripts/local-db.sh; CI provides one.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const owner = process.env.TEST_DATABASE_URL;
const as = (role: string) => { const u = new URL(owner!); u.username = role; u.password = ''; return new pg.Pool({ connectionString: u.toString(), max: 2 }); };

describe.skipIf(!owner)('database isolation', () => {
  let app: pg.Pool, jobs: pg.Pool;
  const mona = randomUUID(), karim = randomUUID(), bank = randomUUID(), hisBank = randomUUID(), deposit = randomUUID();

  /** Runs one piece of work as a signed-in person, the way the server does. */
  async function person<T>(id: string | null, work: (q: pg.PoolClient['query']) => Promise<T>): Promise<T> {
    const c = await app.connect();
    try {
      await c.query('begin');
      if (id) await c.query("select set_config('app.user_id', $1, true)", [id]);
      const r = await work(c.query.bind(c) as pg.PoolClient['query']);
      await c.query('commit');
      return r;
    } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
  }
  const newAsset = (q: pg.PoolClient['query'], id: string, user: string) => q("insert into app.assets (id, user_id, category, name, unit, currency, price_mode) values ($1, $2, 'cash', 'Bank', 'money', 'EGP', 'market')", [id, user]);
  const newDeposit = (q: pg.PoolClient['query'], id: string, user: string, asset: string) => q("insert into app.transactions (id, user_id, type, occurred_on, asset_id, amount) values ($1, $2, 'deposit', '2026-12-01', $3, 500)", [id, user, asset]);

  beforeAll(async () => {
    app = as('mahfazty_app'); jobs = as('mahfazty_jobs');
    for (const [id, account] of [[mona, bank], [karim, hisBank]] as const) {
      await person(id, async q => { await q("insert into app.profiles (user_id, consent_text) values ($1, 'I agree that my records are stored.')", [id]); await newAsset(q, account, id); });
    }
    await person(mona, q => newDeposit(q, deposit, mona, bank));
  });
  afterAll(async () => {
    for (const id of [mona, karim]) await person(id, q => q('delete from app.profiles'));
    await app.end(); await jobs.end();
  });

  test('a person sees their own records only', async () => {
    expect((await person(mona, q => q('select id from app.assets'))).rows).toEqual([{ id: bank }]);
    expect((await person(karim, q => q('select id from app.transactions'))).rowCount).toBe(0);
    expect((await person(karim, q => q('select user_id from app.profiles'))).rows).toEqual([{ user_id: karim }]);
  });
  test('with nobody signed in, nothing is visible, and one request does not leak into the next', async () => {
    for (let i = 0; i < 4; i++) for (const t of ['profiles', 'assets', 'liabilities', 'transactions', 'transaction_revisions', 'snapshots']) {
      expect((await person(null, q => q(`select 1 from app.${t}`))).rowCount).toBe(0);
    }
  });
  test('nobody can write in another person’s name', async () => {
    await expect(person(karim, q => newAsset(q, randomUUID(), mona))).rejects.toThrow(/row-level security/);
    expect((await person(karim, q => q("update app.transactions set amount = 1 where id = $1", [deposit]))).rowCount).toBe(0);
    expect((await person(karim, q => q('delete from app.profiles where user_id = $1', [mona]))).rowCount).toBe(0);
  });
  test('a transaction cannot point at another person’s account, even by its exact id', async () => {
    await expect(person(karim, q => newDeposit(q, randomUUID(), karim, bank))).rejects.toThrow(/foreign key/);
  });
  test('a record cannot be handed over to someone else', async () => {
    await expect(person(mona, q => q('update app.transactions set user_id = $1', [karim]))).rejects.toThrow(/permission denied/);
  });
  test('an edit keeps what was there before, and that record cannot be changed or erased', async () => {
    await person(mona, q => q('update app.transactions set amount = 700 where id = $1', [deposit]));
    const { rows } = await person(mona, q => q('select version, before from app.transaction_revisions where transaction_id = $1', [deposit]));
    expect(rows).toHaveLength(1);
    expect(rows[0].before.amount).toBe(500);
    await expect(person(mona, q => q("update app.transaction_revisions set before = '{}'"))).rejects.toThrow(/permission denied/);
    await expect(person(mona, q => q('delete from app.transaction_revisions'))).rejects.toThrow(/permission denied/);
    await expect(person(mona, q => q('delete from app.transactions'))).rejects.toThrow(/permission denied/);
    expect((await person(karim, q => q('select 1 from app.transaction_revisions'))).rowCount).toBe(0);
  });
  test('clearing assets touches the signed-in person only, and keeps their debts unless told otherwise', async () => {
    const [me, cash, loan, borrow] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()], count = (id: string, t: string) => person(id, async q => (await q(`select 1 from app.${t}`)).rowCount);
    await person(me, async q => {
      await q("insert into app.profiles (user_id, consent_text) values ($1, 'I agree that my records are stored.')", [me]); await newAsset(q, cash, me); await newDeposit(q, randomUUID(), me, cash);
      await q("insert into app.liabilities (id, user_id, name, currency) values ($1, $2, 'Loan', 'EGP')", [loan, me]);
      await q("insert into app.transactions (id, user_id, type, occurred_on, liability_id, account_id, amount) values ($1, $2, 'borrow', '2026-12-01', $3, $4, 100)", [borrow, me, loan, cash]);
    });
    await jobs.query("insert into app.snapshots (user_id, on_date, net_worth, total_assets, total_liabilities, contributed, categories, prices, missing) values ($1, '2026-12-01', 5, 5, 0, 5, '{}', '{}', '[]')", [me]);
    await expect(person(null, q => q('select app.clear_assets(true)'))).rejects.toThrow(/nobody/);
    await expect(jobs.query('select app.clear_assets(true)')).rejects.toThrow(/permission denied/);
    const others = [await count(mona, 'assets'), await count(mona, 'transactions'), await count(karim, 'assets')];
    await person(me, q => q('select app.clear_assets(false)'));
    expect([await count(me, 'assets'), await count(me, 'snapshots'), await count(me, 'liabilities')]).toEqual([0, 0, 1]);
    expect((await person(me, q => q('select id, account_id, amount from app.transactions'))).rows).toEqual([{ id: borrow, account_id: null, amount: '100.00' }]);
    await person(me, q => q('select app.clear_assets(true)'));
    expect([await count(me, 'transactions'), await count(me, 'liabilities'), await count(me, 'profiles')]).toEqual([0, 0, 1]);
    expect([await count(mona, 'assets'), await count(mona, 'transactions'), await count(karim, 'assets')]).toEqual(others);
    await person(me, q => q('delete from app.profiles'));
  });
  test('clearing one asset keeps what other records are worth, and never reaches another person', async () => {
    const [me, a, b, shares, loan] = Array.from({ length: 5 }, () => randomUUID()) as [string, string, string, string, string];
    await person(me, async q => {
      await q("insert into app.profiles (user_id, consent_text) values ($1, 'I agree that my records are stored.')", [me]); await newAsset(q, a, me); await newAsset(q, b, me); await newDeposit(q, randomUUID(), me, a);
      await q("insert into app.assets (id, user_id, category, name, unit, currency, price_mode) values ($1, $2, 'stocks', 'S', 'share', 'EGP', 'manual')", [shares, me]);
      await q("insert into app.liabilities (id, user_id, name, currency) values ($1, $2, 'Loan', 'EGP')", [loan, me]);
      const tx = (cols: string, vals: string, args: unknown[]) => q(`insert into app.transactions (id, user_id, occurred_on, ${cols}) values ($1, $2, '2026-12-02', ${vals})`, [randomUUID(), me, ...args]);
      await tx('type, asset_id, to_asset_id, amount', "'transfer', $3, $4, 200", [a, b]); await tx('type, asset_id, to_asset_id, amount', "'transfer', $3, $4, 50", [b, a]);
      await tx('type, asset_id, account_id, quantity, amount', "'buy', $3, $4, 2, 100", [shares, a]); await tx('type, liability_id, account_id, amount', "'borrow', $3, $4, 10", [loan, a]);
    });
    expect((await person(karim, q => q('select app.clear_asset($1) as done', [a]))).rows).toEqual([{ done: false }]);
    await expect(jobs.query('select app.clear_asset($1)', [a])).rejects.toThrow(/permission denied/);
    expect((await person(me, q => q('select app.clear_asset($1) as done', [a]))).rows).toEqual([{ done: true }]);
    expect((await person(me, q => q('select type, asset_id, to_asset_id, account_id, liability_id, amount from app.transactions order by seq'))).rows).toEqual([
      { type: 'deposit', asset_id: b, to_asset_id: null, account_id: null, liability_id: null, amount: '200.00' }, { type: 'withdraw', asset_id: b, to_asset_id: null, account_id: null, liability_id: null, amount: '50.00' },
      { type: 'buy', asset_id: shares, to_asset_id: null, account_id: null, liability_id: null, amount: '100.00' }, { type: 'borrow', asset_id: null, to_asset_id: null, account_id: null, liability_id: loan, amount: '10.00' }]);
    expect((await person(me, q => q('select app.clear_asset($1) as done', [a]))).rows).toEqual([{ done: false }]);
    await person(me, q => q('delete from app.profiles'));
  });
  test('a circle and a certificate belong to one person, and clearing them leaves every account as it was', async () => {
    const me = randomUUID(), bank = randomUUID(), ring = randomUUID(), debt = randomUUID(), cert = randomUUID();
    await person(me, async q => {
      await q("insert into app.profiles (user_id, consent_text) values ($1, 'I agree that my records are stored.')", [me]); await newAsset(q, bank, me);
      await q("insert into app.assets (id, user_id, category, name, unit, currency, form, price_mode) values ($1, $3, 'savings', 'ring', 'money', 'EGP', 'circle', 'manual'), ($2, $3, 'savings', 'cert', 'money', 'EGP', 'certificate', 'manual')", [ring, cert, me]);
      await q("insert into app.liabilities (id, user_id, name, currency) values ($1, $2, 'ring', 'EGP')", [debt, me]);
      await q("insert into app.circles (asset_id, user_id, liability_id, installment, every, members, turn, starts_on) values ($1, $2, $3, 100, 'month', 5, 2, '2026-10-01')", [ring, me, debt]);
      await q("insert into app.certificates (asset_id, user_id, rates, pays, starts_on, ends_on) values ($1, $2, '{27,22.5}', 'month', '2026-01-01', '2028-01-01')", [cert, me]);
      const tx = (cols: string, vals: string, args: unknown[]) => q(`insert into app.transactions (id, user_id, occurred_on, account_id, ${cols}) values ($1, $2, '2026-12-02', $3, ${vals})`, [randomUUID(), me, bank, ...args]);
      await tx('type, asset_id, quantity, amount', "'buy', $4, 100, 100", [ring]); await tx('type, asset_id, quantity, amount', "'sell', $4, 100, 100", [ring]); await tx('type, liability_id, amount', "'borrow', $4, 400", [debt]); await tx('type, liability_id, amount, fee', "'repay', $4, 100, 5", [debt]);
      await tx('type, asset_id, amount', "'interest', $4, 7", [cert]);
    });
    for (const table of ['circles', 'certificates']) { expect((await person(karim, q => q(`select 1 from app.${table}`))).rowCount, table).toBe(0); expect((await person(null, q => q(`select 1 from app.${table}`))).rowCount, table).toBe(0); await expect(person(me, q => q(`delete from app.${table}`))).rejects.toThrow(/permission denied/); }
    await expect(person(karim, q => q("insert into app.certificates (asset_id, user_id, rates, pays, starts_on, ends_on) values ($1, $2, '{1}', 'month', '2026-01-01', '2027-01-01')", [cert, karim]))).rejects.toThrow();
    for (const id of [ring, cert]) expect((await person(me, q => q('select app.clear_asset($1) as done', [id]))).rows).toEqual([{ done: true }]);
    expect((await person(me, q => q('select type, amount, asset_id = $1 as here from app.transactions order by seq', [bank]))).rows).toEqual([['withdraw', '100.00'], ['deposit', '100.00'], ['deposit', '400.00'], ['withdraw', '105.00'], ['deposit', '7.00']].map(([type, amount]) => ({ type, amount, here: true })));
    expect((await person(me, q => q('select (select count(*) from app.circles)::int + (select count(*) from app.certificates)::int + (select count(*) from app.liabilities)::int as n'))).rows).toEqual([{ n: 0 }]);
    await person(me, q => q('delete from app.profiles'));
  });
  test('zakat choices and goals are private', async () => {
    const goal = randomUUID(); await person(mona, async q => { await q("insert into app.zakat (user_id, nisab, year, jewellery, savings, debts, dates) values ($1, 'silver', 'lunar', true, 'principal', true, 'each')", [mona]); await q("insert into app.goals (id, user_id, name, target, currency) values ($1, $2, 'car', 100, 'EGP')", [goal, mona]); });
    for (const who of [karim, null]) for (const table of ['zakat', 'goals']) expect((await person(who, q => q(`select 1 from app.${table}`))).rowCount, table).toBe(0);
    expect((await person(karim, q => q('delete from app.goals where id = $1', [goal]))).rowCount).toBe(0); expect((await person(karim, q => q('update app.goals set target = 1 where id = $1', [goal]))).rowCount).toBe(0);
    await expect(person(karim, q => q("insert into app.goals (id, user_id, name, target, currency) values ($1, $2, 'x', 1, 'EGP')", [randomUUID(), mona]))).rejects.toThrow(/row-level security/);
    await expect(jobs.query('select 1 from app.goals')).rejects.toThrow(/permission denied/); await expect(jobs.query('select 1 from app.zakat')).rejects.toThrow(/permission denied/);
    expect((await person(mona, q => q('delete from app.goals'))).rowCount).toBe(1);
  });
  test('photos open only for their owner, and their copies wait in the bin after deletion', async () => {
    const photo = randomUUID(), asset = (await person(mona, q => q('select id from app.assets limit 1'))).rows[0]!.id, theirs = (await person(karim, q => q('select id from app.assets limit 1'))).rows[0]!.id, add = "insert into app.photos (id, user_id, asset_id, bytes) values ($1, $2, $3, 3)", file = 'insert into app.photo_files (photo_id, user_id, data) values ($1, $2, $3)';
    await person(mona, async q => { await q(add, [photo, mona, asset]); await q(file, [photo, mona, Buffer.from('abc')]); });
    for (const who of [karim, null]) for (const table of ['photos', 'photo_files']) expect((await person(who, q => q(`select 1 from app.${table}`))).rowCount, table).toBe(0);
    expect((await person(karim, q => q('delete from app.photos where id = $1', [photo]))).rowCount).toBe(0);
    await expect(person(karim, q => q(add, [randomUUID(), mona, asset]))).rejects.toThrow(/row-level security/); await expect(person(karim, q => q(add, [randomUUID(), karim, asset]))).rejects.toThrow(/foreign key/);
    const other = randomUUID(); await person(karim, q => q(add, [other, karim, theirs])); await expect(person(mona, q => q(file, [other, mona, Buffer.from('x')]))).rejects.toThrow(/row-level security/);
    for (const table of ['photos', 'photo_files']) await expect(jobs.query(`select 1 from app.${table}`)).rejects.toThrow(/permission denied/); await expect(person(mona, q => q('select 1 from app.photo_trash'))).rejects.toThrow(/permission denied/);
    await person(mona, q => q('delete from app.photos')); await person(karim, q => q('delete from app.photos'));
    expect((await person(mona, q => q('select 1 from app.photo_files'))).rowCount).toBe(0); expect((await jobs.query('select 1 from app.photo_trash where photo_id = any($1)', [[photo, other]])).rowCount).toBe(2); await jobs.query('delete from app.photo_trash');
    expect((await person(mona, q => q('select app.photo_room() as room'))).rows).toEqual([{ room: 'ok' }]);
  });
  test('price alerts are private, and the hourly job can only mark them', async () => {
    const id = randomUUID(); await person(mona, q => q("insert into app.price_alerts (id, user_id, symbol, price, rises, lang) values ($1, $2, 'USD', 60, true, 'ar')", [id, mona]));
    expect((await person(karim, q => q('select 1 from app.price_alerts'))).rowCount).toBe(0); expect((await person(karim, q => q('delete from app.price_alerts'))).rowCount).toBe(0); await expect(person(mona, q => q('update app.price_alerts set price = 1'))).rejects.toThrow(/permission denied/);
    await expect(jobs.query("update app.price_alerts set email = 'x@example.com'")).rejects.toThrow(/permission denied/); expect((await jobs.query('update app.price_alerts set reached_at = now(), reached_price = 60 where id = $1', [id])).rowCount).toBe(1);
    expect((await person(mona, q => q('delete from app.price_alerts'))).rowCount).toBe(1);
  });
  test('login codes, devices and reports belong to one person, and only reports reach the people who run the app', async () => {
    const report = randomUUID();
    await person(mona, async q => { await q("insert into app.second_factors (user_id, secret) values ($1, 'sealed')", [mona]); await q('insert into app.recovery_codes (user_id, hash) values ($1, $2)', [mona, 'a'.repeat(64)]); await q("insert into app.sessions (user_id, session_id, device) values ($1, 's1', 'Chrome')", [mona]); await q("insert into app.feedback (id, user_id, kind, message, page) values ($1, $2, 'idea', 'hello', '/overview')", [report, mona]); });
    for (const t of ['second_factors', 'recovery_codes', 'sessions', 'feedback']) { expect((await person(karim, q => q(`select 1 from app.${t}`))).rowCount, t).toBe(0); expect((await person(null, q => q(`select 1 from app.${t}`))).rowCount, t).toBe(0); }
    expect((await person(karim, q => q('update app.sessions set passed_at = now()'))).rowCount).toBe(0); expect((await person(karim, q => q('delete from app.second_factors'))).rowCount).toBe(0);
    await expect(person(karim, q => q("insert into app.sessions (user_id, session_id, passed_at) values ($1, 's2', now())", [mona]))).rejects.toThrow(/row-level security/);
    for (const t of ['second_factors', 'recovery_codes', 'sessions']) await expect(jobs.query(`select 1 from app.${t}`)).rejects.toThrow(/permission denied/);
    expect((await jobs.query('select message from app.feedback where id = $1', [report])).rows).toEqual([{ message: 'hello' }]); expect((await jobs.query('update app.feedback set done_at = now() where id = $1', [report])).rowCount).toBe(1); await expect(jobs.query("update app.feedback set message = 'x'")).rejects.toThrow(/permission denied/); await expect(person(mona, q => q('update app.feedback set done_at = null'))).rejects.toThrow(/permission denied/);
    expect((await person(mona, q => q('delete from app.second_factors'))).rowCount).toBe(1); expect((await person(mona, q => q('select 1 from app.recovery_codes'))).rowCount).toBe(0);
  });
  test('plans, loans, cars, challenges and the linked chat belong to one person', async () => {
    const lent = randomUUID(), car = randomUUID(), text = 'I agree that messages pass through Telegram.';
    await person(mona, async q => {
      await q("insert into app.assets (id, user_id, category, name, unit, currency, price_mode) values ($1, $2, 'lent', 'Ali', 'money', 'EGP', 'manual'), ($3, $2, 'other', 'Car', 'own', 'EGP', 'manual')", [lent, mona, car]);
      await q("insert into app.checkup (user_id, monthly) values ($1, 9000)", [mona]); await q("insert into app.plans (id, user_id, kind, name) values ($1, $2, 'wedding', 'Wedding')", [randomUUID(), mona]); await q("insert into app.challenges (id, user_id, name, amount, weeks, starts_on) values ($1, $2, 'c', 10, 10, '2026-12-01')", [randomUUID(), mona]);
      await q('insert into app.owed (asset_id, user_id) values ($1, $2)', [lent, mona]); await q('insert into app.cars (asset_id, user_id) values ($1, $2)', [car, mona]); await q('insert into app.telegram (user_id, consent_text) values ($1, $2)', [mona, text]);
    });
    for (const t of ['checkup', 'plans', 'challenges', 'owed', 'cars', 'telegram']) { expect((await person(karim, q => q(`select 1 from app.${t}`))).rowCount, t).toBe(0); expect((await person(null, q => q(`select 1 from app.${t}`))).rowCount, t).toBe(0); expect((await person(karim, q => q(`delete from app.${t}`))).rowCount, t).toBe(0); await expect(jobs.query(`select 1 from app.${t}`), t).rejects.toThrow(/permission denied/); }
    // Someone else's asset can't be marked as a loan or a car, even by its exact id.
    await expect(person(karim, q => q('insert into app.owed (asset_id, user_id) values ($1, $2)', [hisBank, mona]))).rejects.toThrow(/row-level security/); await expect(person(karim, q => q('insert into app.cars (asset_id, user_id) values ($1, $2)', [bank, karim]))).rejects.toThrow(/foreign key/);
  });
  test('a chat is linked once, by a code that is still fresh, and opens one person only', async () => {
    const chat = Math.floor(Math.random() * 1e12), hash = (c: string) => c.repeat(64), link = (code: string, to = chat) => person(null, q => q<{ id: string | null }>('select app.telegram_link($1, $2) as id', [code, to])).then(r => r.rows[0]!.id), who = () => person(null, q => q<{ id: string | null }>('select app.telegram_person($1) as id', [chat])).then(r => r.rows[0]!.id);
    const code = (id: string, c: string, until: string) => person(id, q => q("insert into app.telegram (user_id, code_hash, code_until, consent_text) values ($1, $2, now() + $3::interval, 'I agree that messages pass through Telegram.') on conflict (user_id) do update set code_hash = excluded.code_hash, code_until = excluded.code_until", [id, hash(c), until]));
    await code(mona, 'c', '-1 minute'); expect(await link(hash('c'))).toBeNull(); expect(await who()).toBeNull();
    await code(mona, 'd', '5 minutes'); expect(await link(hash('d'))).toBe(mona); expect(await link(hash('d'), chat + 1)).toBeNull(); expect(await who()).toBe(mona);
    // The same chat, linked by someone else, stops answering for the first person.
    await code(karim, 'e', '5 minutes'); expect(await link(hash('e'))).toBe(karim); expect(await who()).toBe(karim); expect((await person(mona, q => q('select chat_id from app.telegram'))).rows).toEqual([{ chat_id: null }]);
    await person(karim, q => q('delete from app.telegram')); expect(await who()).toBeNull();
  });
  test('usage is counted without a person, and only the people who run the app can read it', async () => {
    const o = new pg.Client({ connectionString: owner }); await o.connect();
    await o.query("delete from app.usage where feature = 'test-page'"); for (const first of [true, false, false]) await person(null, q => q("select app.count_use('test-page', $1)", [first]));
    expect((await jobs.query("select opens, devices from app.usage where feature = 'test-page'")).rows).toEqual([{ opens: 3, devices: 1 }]); await expect(person(mona, q => q('select 1 from app.usage'))).rejects.toThrow(/permission denied/); await expect(person(mona, q => q("insert into app.usage (on_date, feature) values ('2026-12-01', 'x-x')"))).rejects.toThrow(/permission denied/);
    expect((await o.query("select column_name from information_schema.columns where table_schema = 'app' and table_name = 'usage' order by 1")).rows.map(r => r.column_name)).toEqual(['devices', 'feature', 'on_date', 'opens']); await o.query("delete from app.usage where feature = 'test-page'"); await o.end();
  });
  test('people cannot invent market prices or snapshots', async () => {
    await expect(person(mona, q => q("insert into app.market_prices (symbol, price, source, observed_at) values ('gold', 1, 'x', now())"))).rejects.toThrow(/permission denied/);
    await expect(person(mona, q => q("insert into app.snapshots values ($1, '2026-12-01', 1, 1, 0, 0, '{}', '{}', '[]')", [mona]))).rejects.toThrow(/permission denied/);
  });
  test('the daily job can read figures but not names, and cannot change records', async () => {
    await expect(jobs.query('select display_name from app.profiles')).rejects.toThrow(/permission denied/);
    await expect(jobs.query('update app.transactions set amount = 1')).rejects.toThrow(/permission denied/);
    await expect(jobs.query('delete from app.snapshots')).rejects.toThrow(/permission denied/);
    expect((await jobs.query('select 1 from app.transactions where user_id = $1', [mona])).rowCount).toBe(1);
  });
  test('deleting a profile removes every record that belonged to it', async () => {
    const id = randomUUID(), a = randomUUID(), t = randomUUID();
    await person(id, async q => { await q("insert into app.profiles (user_id, consent_text) values ($1, 'I agree that my records are stored.')", [id]); await newAsset(q, a, id); await newDeposit(q, t, id, a); await q('update app.transactions set amount = 9'); await q("insert into app.second_factors (user_id, secret) values ($1, 'x')", [id]); await q('insert into app.recovery_codes (user_id, hash) values ($1, $2)', [id, 'b'.repeat(64)]); await q("insert into app.sessions (user_id, session_id) values ($1, 's')", [id]); await q("insert into app.feedback (id, user_id, kind, message, page) values ($1, $1, 'idea', 'hello', '/')", [id]); });
    await person(id, q => q('delete from app.profiles'));
    const o = new pg.Client({ connectionString: owner }); await o.connect();
    for (const table of ['profiles', 'assets', 'transactions', 'transaction_revisions', 'sessions', 'feedback', 'second_factors', 'recovery_codes']) expect((await o.query(`select 1 from app.${table} where user_id = $1`, [id])).rowCount, table).toBe(0);
    await o.end();
  });
});
