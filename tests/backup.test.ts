// A backup is only worth something if it comes back. Restores into a separate, empty database and compares every row.
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { dump, seal, unseal, type Backup } from '@/lib/backup';
import { rehearse } from '@/server/backup';

const key = randomBytes(32).toString('base64');
const small: Backup = { format: 1, takenAt: '2026-12-27T00:00:00.000Z', tables: [{ name: 'profiles', columns: ['user_id'], rows: '[{"user_id": 12345678901234567890.123456}]' }] };

describe('the backup file', () => {
  test('opens again exactly as it was, and says nothing to someone without the key', () => {
    const file = seal(small, key);
    expect(unseal(file, key)).toEqual(small);
    expect(file.includes('profiles')).toBe(false);
    expect(() => unseal(file, randomBytes(32).toString('base64'))).toThrow(/damaged/);
  });
  test('a changed byte, a missing key or another kind of file is refused', () => {
    const file = seal(small, key), bad = Buffer.from(file); bad[bad.length - 1]! ^= 1;
    expect(() => unseal(bad, key)).toThrow(/damaged/);
    expect(() => seal(small, undefined)).toThrow(/BACKUP_KEY/);
    expect(() => unseal(Buffer.from('hello'), key)).toThrow(/not a Mahfazty/);
  });
});

const owner = process.env.TEST_DATABASE_URL;
describe.skipIf(!owner)('restoring', () => {
  const me = randomUUID(), gold = randomUUID(), tx = randomUUID(), copy = `restore_${randomBytes(4).toString('hex')}`;
  const at = (db: string, role = 'owner') => { const u = new URL(owner!); u.pathname = `/${db}`; if (role !== 'owner') { u.username = role; u.password = ''; } return u.toString(); };
  const dir = mkdtempSync(join(tmpdir(), 'mahfazty-'));
  let db: pg.Client, backup: Backup;
  const run = (c: pg.Client) => (sql: string, values?: unknown[]) => c.query(sql, values);

  beforeAll(async () => {
    db = new pg.Client({ connectionString: owner }); await db.connect();
    await db.query(`create database ${copy}`);
    await db.query("insert into app.profiles (user_id, display_name, consent_text) values ($1, 'منى \"م\" \\ 💛', 'I agree that my records are stored.')", [me]);
    await db.query("insert into app.assets (id, user_id, category, name, unit, currency, fineness, price_mode) values ($1, $2, 'gold', 'جنيه دهب', 'gram', 'EGP', 875, 'market')", [gold, me]);
    await db.query("insert into app.transactions (id, user_id, type, occurred_on, asset_id, quantity, price, cost) values ($1, $2, 'open', '2026-11-11', $3, 12345678901234.123456, 5516.67, 1234567890123456.78)", [tx, me, gold]);
    await db.query("update app.transactions set memo = 'بعد التعديل' where id = $1", [tx]);
    await db.query("insert into app.market_prices (symbol, price, source, observed_at) values ('gold', 6304.812345, 'backup-test', '2001-01-01T00:00:00.123456Z')");
    await db.query("insert into app.snapshots values ($1, '2026-12-01', 5, 5, 0, 5, '{\"gold\": {\"value\": \"5.00\"}}', '{}', '[]')", [me]);
    // Other tests change the same database at the same time, so everything here works from one dump.
    backup = { format: 1, takenAt: new Date().toISOString(), tables: await dump(run(db)) };
  });
  afterAll(async () => {
    await db.query('delete from app.profiles where user_id = $1', [me]);
    await db.query("delete from app.market_prices where source = 'backup-test'");
    await db.query(`drop database ${copy}`); await db.end(); rmSync(dir, { recursive: true });
  });

  test('every table with records is in the backup', async () => {
    const { rows } = await db.query("select table_name from information_schema.tables where table_schema = 'app' and table_name not in ('backups', 'day_gaps', 'photo_files')");
    expect(backup.tables.map(t => t.name).sort()).toEqual(rows.map(r => r.table_name).sort());
  });
  test('only the jobs role can take one', async () => {
    const c = new pg.Client({ connectionString: at(new URL(owner!).pathname.slice(1), 'mahfazty_app') }); await c.connect();
    await expect(c.query('select * from app.dump()')).rejects.toThrow(/permission denied/); await c.end();
  });
  test('the weekly rehearsal brings back every row, then leaves nothing behind', async () => {
    await rehearse(unseal(seal(backup, key), key), at(copy));
    const c = new pg.Client({ connectionString: at(copy) }); await c.connect();
    expect((await c.query("select 1 from information_schema.schemata where schema_name = 'app'")).rowCount).toBe(0); await c.end();
  });
  test('the rehearsal notices when something does not come back', async () => {
    const bad = structuredClone(backup), t = bad.tables.find(x => x.name === 'transactions')!; t.columns = t.columns.filter(c => c !== 'memo');
    await expect(rehearse(bad, at(copy))).rejects.toThrow(/transactions/);
  });
  test('the restore script fills an empty database, exactly, and refuses one with records', async () => {
    const file = join(dir, 'a.mhfz'), env = { ...process.env, BACKUP_KEY: key, OWNER_DATABASE_URL: at(copy) }; writeFileSync(file, seal(backup, key));
    execFileSync('node', ['scripts/migrate.mjs'], { env });
    expect(execFileSync('node', ['scripts/restore.mjs', file], { env }).toString()).toMatch(/Restored the backup/);
    const c = new pg.Client({ connectionString: at(copy) }); await c.connect();
    const row = (await c.query('select quantity, cost, memo, version, seq from app.transactions where id = $1', [tx])).rows[0];
    expect(row).toMatchObject({ quantity: '12345678901234.123456', cost: '1234567890123456.78', memo: 'بعد التعديل', version: 2 });
    // A new record takes the next number and clashes with nothing.
    const next = await c.query("insert into app.transactions (id, user_id, type, occurred_on, asset_id, price) values ($1, $2, 'value', '2026-12-01', $3, 1) returning seq", [randomUUID(), me, gold]);
    expect(BigInt(next.rows[0].seq) > BigInt(row.seq)).toBe(true); await c.end();
    expect(() => execFileSync('node', ['scripts/restore.mjs', file], { env, stdio: 'pipe' })).toThrow(/already has records/);
  });
});
