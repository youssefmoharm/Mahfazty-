import 'server-only';
import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';

// Dates stay as YYYY-MM-DD text and numbers as decimal text, so nothing is rounded or shifted on the way.
pg.types.setTypeParser(pg.types.builtins.DATE, x => x);
export type Query = <R extends pg.QueryResultRow = pg.QueryResultRow>(sql: string, values?: unknown[]) => Promise<pg.QueryResult<R>>;

const pools: Partial<Record<'DATABASE_URL' | 'JOBS_DATABASE_URL', pg.Pool>> = {};
function pool(name: 'DATABASE_URL' | 'JOBS_DATABASE_URL') {
  if (!pools[name]) {
    const connectionString = process.env[name];
    if (!connectionString) throw new Error(`${name} is not set`);
    pools[name] = new pg.Pool({ connectionString, max: 5, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 });
    pools[name].on('error', e => console.error('Idle database connection failed', e.message));
    attachDatabasePool(pools[name]);
  }
  return pools[name];
}

async function transaction<T>(name: 'DATABASE_URL' | 'JOBS_DATABASE_URL', before: (q: Query) => Promise<unknown>, work: (q: Query) => Promise<T>): Promise<T> {
  const c = await pool(name).connect();
  const q: Query = (sql, values) => c.query(sql, values);
  let broken: Error | undefined;
  try {
    await c.query('begin');
    await before(q);
    const r = await work(q);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch((x: Error) => { broken = x; });
    throw e;
  } finally { c.release(broken); }
}

/**
 * The only way the app reaches people's records. The person's id lasts for this one database transaction,
 * and row-level security hides everyone else's rows even if a query forgets to filter.
 */
export const asPerson = <T>(userId: string, work: (q: Query) => Promise<T>) =>
  transaction('DATABASE_URL', q => q("select set_config('app.user_id', $1, true)", [userId]), work);

/** The same, for sharing: the database also needs the person's verified address to match an invitation. */
export const asGuest = <T>(person: { id: string; email: string }, work: (q: Query) => Promise<T>) =>
  transaction('DATABASE_URL', q => q("select set_config('app.user_id', $1, true), set_config('app.email', $2, true)", [person.id, person.email]), work);

/** For the daily job: stores prices and snapshots, and cannot change anyone's records. */
export const asJob = <T>(work: (q: Query) => Promise<T>) => transaction('JOBS_DATABASE_URL', async () => {}, work);
