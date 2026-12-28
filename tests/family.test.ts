import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { sharedView, type SharedRecords } from '@/lib/family';
import { MARKET } from './build';

const asset = (id: string, x: Partial<SharedRecords['assets'][0]> = {}): SharedRecords['assets'][0] => ({ id, category: 'cash', name: id, unit: 'money', currency: 'EGP', fineness: null, form: null, price_mode: 'market', ...x });
let n = 0; const move = (x: Partial<SharedRecords['transactions'][0]> & { type: SharedRecords['transactions'][0]['type'] }): SharedRecords['transactions'][0] => ({ id: `s${++n}`, seq: n, date: '2026-01-01', asset_id: null, to_asset_id: null, account_id: null, quantity: null, amount: null, currency: 'EGP', rate: '1', price: null, fee: null, ...x });
describe('what a family member sees', () => {
  test('a shared account keeps its true balance when the other side is not shared', () => {
    const v = sharedView({ owner: 'x', assets: [asset('bank')], transactions: [move({ type: 'open', asset_id: 'bank', quantity: '1000' }), move({ type: 'buy', account_id: 'bank', amount: '300', fee: '10' }), move({ type: 'sell', account_id: 'bank', amount: '200', fee: '5' }), move({ type: 'transfer', asset_id: 'bank', amount: '100' }), move({ type: 'transfer', to_asset_id: 'bank', amount: '40' }), move({ type: 'borrow', account_id: 'bank', amount: '500' }), move({ type: 'repay', account_id: 'bank', amount: '50' })] }, MARKET);
    expect(v.total.toFixed()).toBe('1275');
  });
  test('gold is worth its weight at today’s price, with no need to know what was paid', () => {
    const v = sharedView({ owner: 'x', assets: [asset('ring', { category: 'gold', unit: 'gram', fineness: '875' })], transactions: [move({ type: 'open', asset_id: 'ring', quantity: '10' }), move({ type: 'buy', asset_id: 'ring', quantity: '2' }), move({ type: 'sell', asset_id: 'ring', quantity: '4' })] }, MARKET);
    expect(v.total.toFixed()).toBe('42000');
  });
});

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)('sharing, in the database', () => {
  let app: pg.Pool, jobs: pg.Pool; const mona = randomUUID(), karim = randomUUID(), sara = randomUUID(), bank = randomUUID(), gold = randomUUID(), share = randomUUID(), tag = randomUUID().slice(0, 8), mail = { [karim]: `karim-${tag}@example.com`, [sara]: `sara-${tag}@example.com`, [mona]: `mona-${tag}@example.com` };
  type Q = (text: string, values?: unknown[]) => Promise<pg.QueryResult>;
  const pool = (role: string) => { const u = new URL(url!); u.username = role; u.password = ''; return new pg.Pool({ connectionString: u.toString(), max: 2 }); };
  async function be<T>(id: string | null, work: (q: Q) => Promise<T>, email = id ? mail[id]! : ''): Promise<T> { const c = await app.connect(); try { await c.query('begin'); await c.query("select set_config('app.user_id', $1, true), set_config('app.email', $2, true)", [id ?? '', email]); const r = await work((t, v) => c.query(t, v)); await c.query('commit'); return r; } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); } }
  const records = (id: string | null, s = share) => be(id, async q => (await q('select app.shared_records($1) as r', [s])).rows[0].r as SharedRecords | null), invitations = (id: string | null) => be(id, async q => (await q('select * from app.my_invitations()')).rows), accept = (id: string | null) => be(id, async q => (await q('select app.accept_share($1) as ok', [share])).rows[0].ok);
  const invite = (q: Q, id = share, user = mona, assets = [bank]) => q("insert into app.shares (id, user_id, owner_name, email, assets, agreed_text) values ($1, $2, 'Mona', $3, $4, 'I agree')", [id, user, mail[karim], assets]);
  beforeAll(async () => {
    app = pool('mahfazty_app'); jobs = pool('mahfazty_jobs');
    for (const id of [mona, karim, sara]) await be(id, q => q("insert into app.profiles (user_id, consent_text) values ($1, 'I agree that my records are stored.')", [id]));
    await be(mona, async q => { for (const [id, name, c, u] of [[bank, 'Shared bank', 'cash', 'money'], [gold, 'Secret gold', 'gold', 'gram']]) await q('insert into app.assets (id, user_id, category, name, unit, currency, fineness, form, price_mode) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)', [id, mona, c, name, u, 'EGP', c === 'gold' ? '875' : null, c === 'gold' ? 'jewellery' : null, 'market']);
      await q("insert into app.transactions (id, user_id, type, occurred_on, asset_id, amount, memo) values ($1, $2, 'deposit', '2026-12-01', $3, 5000, 'private note')", [randomUUID(), mona, bank]); await q("insert into app.transactions (id, user_id, type, occurred_on, asset_id, quantity, amount) values ($1, $2, 'buy', '2026-12-02', $3, 3, 7771.31)", [randomUUID(), mona, gold]); await invite(q); });
  });
  afterAll(async () => { for (const id of [mona, karim, sara]) await be(id, q => q('delete from app.profiles')); await app.end(); await jobs.end(); });

  test('only the invited address sees the invitation, and nothing is shown before it is accepted', async () => {
    expect(await invitations(karim)).toMatchObject([{ id: share, owner_name: 'Mona', accepted: false }]); for (const id of [sara, mona, null]) { expect(await invitations(id)).toEqual([]); expect(await accept(id)).toBe(false); } expect(await records(karim)).toBeNull();
    expect((await be(null, q => q('select app.is_admitted($1) as ok', [mail[karim]!.toUpperCase()]))).rows[0].ok).toBe(true); expect((await be(null, q => q('select app.is_admitted($1) as ok', [mail[sara]]))).rows[0].ok).toBe(false);
  });
  test('the person invited sees the chosen assets only, without notes', async () => {
    expect(await accept(karim)).toBe(true); expect(await accept(karim)).toBe(false); const r = (await records(karim))!; expect(r.assets.map(a => a.name)).toEqual(['Shared bank']); expect(r.transactions).toHaveLength(1); const all = JSON.stringify(r); for (const x of ['Secret', gold, '7771.31', 'private note', mona]) expect(all).not.toContain(x);
    for (const id of [sara, mona, null]) expect(await records(id)).toBeNull();
  });
  test('gold bought is shown without what was paid', async () => { const other = randomUUID(); await be(mona, async q => { await q('delete from app.shares'); await invite(q, other, mona, [gold]); }); await be(karim, q => q('select app.accept_share($1)', [other])); const r = (await records(karim, other))!; expect(r.transactions[0]).toMatchObject({ quantity: '3.000000', amount: null }); expect(JSON.stringify(r)).not.toContain('7771.31'); await be(mona, async q => { await q('delete from app.shares'); await invite(q); }); await accept(karim); });
  test('it gives no way into the owner’s tables', async () => {
    for (const id of [karim, sara, null]) await be(id, async q => { for (const t of ['shares', 'assets', 'transactions']) expect((await q(`select 1 from app.${t}`)).rowCount).toBe(0); expect((await q("update app.assets set name = 'x'")).rowCount).toBe(0); expect((await q('delete from app.shares')).rowCount).toBe(0); });
    await expect(be(karim, q => q('update app.shares set viewer_id = $1', [karim]))).rejects.toThrow(/permission denied/); await expect(be(karim, q => q('select * from app.admitted'))).rejects.toThrow(/permission denied/);
    await expect(be(karim, q => invite(q, randomUUID(), mona))).rejects.toThrow(/row-level security/); await expect(be(mona, q => q("insert into app.shares (id, user_id, owner_name, email, assets, agreed_text, viewer_id) values ($1, $2, 'M', 'z@example.com', $3, 'x', $4)", [randomUUID(), mona, [bank], sara]))).rejects.toThrow(/permission denied/);
    await expect(jobs.query('select * from app.shares')).rejects.toThrow(/permission denied/); await expect(jobs.query('select app.shared_records($1)', [share])).rejects.toThrow(/permission denied/);
  });
  test('sharing someone else’s asset shows nothing', async () => { const other = randomUUID(); await be(sara, q => invite(q, other, sara, [bank])); await be(karim, q => q('select app.accept_share($1)', [other])); expect(await records(karim, other)).toMatchObject({ assets: [], transactions: [] }); await be(sara, q => q('delete from app.shares')); });
  test('access ends at once when either side ends it', async () => {
    await be(mona, q => q('delete from app.shares where id = $1', [share])); expect(await records(karim)).toBeNull(); expect(await invitations(karim)).toEqual([]);
    await be(mona, q => invite(q)); await accept(karim); expect(await records(karim)).not.toBeNull(); expect(await be(sara, async q => (await q('select app.leave_share($1) as ok', [share])).rows[0].ok)).toBe(false); expect(await be(karim, async q => (await q('select app.leave_share($1) as ok', [share])).rows[0].ok)).toBe(true); expect(await records(karim)).toBeNull(); expect((await be(mona, q => q('select 1 from app.shares'))).rowCount).toBe(0);
  });
  test('assistant questions are counted per person, and not at all without consent', async () => {
    const count = (id: string, mine: number, all = 1e6) => be(id, async q => (await q('select app.count_question($1, $2) as ok', [mine, all])).rows[0].ok); expect(await count(sara, 9)).toBe(false);
    await be(sara, q => q("insert into app.assistant (user_id, agreed_text) values ($1, 'yes')", [sara])); expect([await count(sara, 2), await count(sara, 2), await count(sara, 2), await count(sara, 9, 1)]).toEqual([true, true, false, false]);
    expect((await be(karim, q => q('select 1 from app.assistant'))).rowCount).toBe(0); await expect(be(sara, q => q('update app.assistant set used = 0'))).rejects.toThrow(/permission denied/);
  });
  test('conversations and memories are read by their owner only, even while sharing, and go with the account', async () => {
    const chat = randomUUID(), gone = randomUUID(), say = (q: Q, id: string, user: string, text = 'secret') => q("insert into app.chat_messages (chat_id, user_id, role, content) values ($1, $2, 'user', $3)", [id, user, text]);
    await be(gone, q => q("insert into app.profiles (user_id, consent_text) values ($1, 'I agree that my records are stored.')", [gone]), 'gone@example.com');
    for (const [id, user] of [[chat, mona], [randomUUID(), gone]] as const) await be(user, async q => { await q("insert into app.chats (id, user_id, title) values ($1, $2, 'secret')", [id, user]); await say(q, id, user); await q("insert into app.memories (id, user_id, note) values (gen_random_uuid(), $1, 'secret')", [user]); }, 'x@example.com');
    await be(mona, q => invite(q, randomUUID())); for (const id of [karim, sara, null]) await be(id, async q => { for (const t of ['chats', 'chat_messages', 'memories']) { expect((await q(`select 1 from app.${t}`)).rowCount).toBe(0); expect((await q(`delete from app.${t}`)).rowCount).toBe(0); } });
    await expect(be(karim, q => say(q, chat, karim))).rejects.toThrow(/foreign key/); await expect(be(karim, q => say(q, chat, mona))).rejects.toThrow(/row-level security/); await expect(jobs.query('select 1 from app.chats')).rejects.toThrow(/permission denied/); await expect(be(mona, q => q("update app.chat_messages set content = 'x'"))).rejects.toThrow(/permission denied/);
    const owner = pool('owner'); try { expect((await owner.query('select table_name from app.dump_tables()')).rows.map(r => r.table_name)).toEqual(expect.arrayContaining(['chats', 'chat_messages', 'memories'])); await owner.query('delete from app.profiles where user_id = $1', [gone]); for (const t of ['chats', 'chat_messages', 'memories']) expect((await owner.query(`select 1 from app.${t} where user_id = $1`, [gone])).rowCount).toBe(0); } finally { await owner.end(); }
  });
  test('installments, leases, reminders, imports and papers belong to one person, and point only at their own records', async () => {
    const loan = randomUUID(), flat = randomUUID(), tables = ['debt_plans', 'leases', 'reminders', 'imports', 'legacy'];
    await be(mona, async q => {
      await q("insert into app.liabilities (id, user_id, name, currency) values ($1, $2, 'loan', 'EGP')", [loan, mona]); await q("insert into app.assets (id, user_id, category, name, unit, currency, price_mode) values ($1, $2, 'real_estate', 'flat', 'own', 'EGP', 'manual')", [flat, mona]);
      await q("insert into app.debt_plans (liability_id, user_id, installment, starts_on) values ($1, $2, 100, '2026-01-01')", [loan, mona]); await q("insert into app.leases (asset_id, user_id, rent, every, starts_on) values ($1, $2, 100, 1, '2026-01-01')", [flat, mona]);
      await q("insert into app.reminders (id, user_id, title, on_date, every) values ($1, $2, 'x', '2027-01-01', 0)", [randomUUID(), mona]); await q('insert into app.imports (id, user_id, assets) values ($1, $2, $3)', [randomUUID(), mona, [flat]]); await q("insert into app.legacy (user_id, notes) values ($1, 'x')", [mona]);
    });
    for (const id of [karim, null]) await be(id, async q => { for (const t of tables) expect((await q(`select 1 from app.${t}`)).rowCount).toBe(0); }); for (const t of tables) await expect(jobs.query(`select 1 from app.${t}`)).rejects.toThrow(/permission denied/);
    await expect(be(karim, q => q("insert into app.debt_plans (liability_id, user_id, installment, starts_on) values ($1, $2, 100, '2026-01-01')", [loan, karim]))).rejects.toThrow(/not a debt/); await expect(be(karim, q => q("insert into app.leases (asset_id, user_id, rent, every, starts_on) values ($1, $2, 100, 1, '2026-01-01')", [flat, karim]))).rejects.toThrow(/not a property/);
    await expect(be(mona, q => q("insert into app.leases (asset_id, user_id, rent, every, starts_on) values ($1, $2, 100, 1, '2026-01-01')", [bank, mona]))).rejects.toThrow(/not a property/);
    const owner = pool('owner'); try { expect((await owner.query('select table_name from app.dump_tables()')).rows.map(r => r.table_name)).toEqual(expect.arrayContaining([...tables, 'chats', 'memories'])); } finally { await owner.end(); }
  });
  test('inflation figures are read by everyone and written by the jobs only', async () => { await expect(be(sara, q => q("insert into app.inflation values ('IMF', '1990-01-01', 1)"))).rejects.toThrow(/permission denied/); await jobs.query("insert into app.inflation (source, month, value) values ('IMF', '1990-01-01', 1) on conflict (source, month) do update set value = excluded.value"); expect((await be(null, q => q("select 1 from app.inflation where month = '1990-01-01'"))).rowCount).toBe(1); });
});
