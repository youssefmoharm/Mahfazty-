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
    await person(id, async q => { await q("insert into app.profiles (user_id, consent_text) values ($1, 'I agree that my records are stored.')", [id]); await newAsset(q, a, id); await newDeposit(q, t, id, a); await q('update app.transactions set amount = 9'); });
    await person(id, q => q('delete from app.profiles'));
    const o = new pg.Client({ connectionString: owner }); await o.connect();
    for (const table of ['profiles', 'assets', 'transactions', 'transaction_revisions']) expect((await o.query(`select 1 from app.${table} where user_id = $1`, [id])).rowCount, table).toBe(0);
    await o.end();
  });
});
