// The backup file: how it is sealed, opened and put back. Used by the server and by scripts/restore.mjs.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';

/** `rows` is JSON text exactly as the database wrote it. It is never parsed here, because JavaScript would round long numbers. */
export interface Table { name: string; columns: string[]; rows: string }
export interface Backup { format: 1; takenAt: string; tables: Table[] }
type Run = (sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>;

const MAGIC = Buffer.from('MHFZ1');
const keyOf = (key: string | undefined) => {
  const k = Buffer.from(key ?? '', 'base64');
  if (k.length !== 32) throw new Error('BACKUP_KEY must be 32 bytes in base64');
  return k;
};

/** Encrypts with AES-256-GCM, which also reveals any change to the file. */
export function sealBytes(data: Buffer, key: string | undefined): Buffer {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', keyOf(key), iv), body = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), body]);
}
export function unsealBytes(file: Buffer, key: string | undefined): Buffer {
  if (!file.subarray(0, 5).equals(MAGIC)) throw new Error('This is not a Mahfazty backup');
  const d = createDecipheriv('aes-256-gcm', keyOf(key), file.subarray(5, 17), { authTagLength: 16 }).setAuthTag(file.subarray(17, 33));
  try { return Buffer.concat([d.update(file.subarray(33)), d.final()]); } catch { throw new Error('The backup is damaged, or BACKUP_KEY is not the key it was made with'); }
}
export const seal = (b: Backup, key: string | undefined): Buffer => sealBytes(gzipSync(JSON.stringify(b)), key);
export function unseal(file: Buffer, key: string | undefined): Backup {
  const b = JSON.parse(gunzipSync(unsealBytes(file, key)).toString()) as Backup;
  if (b.format !== 1) throw new Error(`This backup has an unknown format: ${b.format}`);
  return b;
}

export const dump = async (run: Run) => (await run('select name, columns, rows from app.dump()')).rows as Table[];

const word = (x: string) => { if (!/^[a-z_]+$/.test(x)) throw new Error(`Unexpected name in the backup: ${x}`); return x; };
/** Puts a backup into a database that has the app's tables and nobody's records. Run it inside one transaction. */
export async function restore(run: Run, b: Backup) {
  if ((await run('select 1 from app.profiles limit 1')).rows.length) throw new Error('This database already has records in it. Restore into an empty one.');
  for (const { name, columns, rows } of b.tables) {
    if (name === 'people') continue;
    const cols = columns.map(word).join(', ');
    await run(`insert into app.${word(name)} (${cols}) overriding system value select ${cols} from jsonb_populate_recordset(null::app.${name}, $1::jsonb)`, [rows]);
  }
  // New records continue after the restored ones.
  for (const [t, c] of [['transactions', 'seq'], ['market_prices', 'id']]) await run(`select setval(pg_get_serial_sequence('app.${t}', '${c}'), coalesce(max(${c}), 0) + 1, false) from app.${t}`);
}
/** What differs between a backup and a database it was restored into. Empty when they are identical. */
export async function differences(run: Run, b: Backup): Promise<string[]> {
  const now = new Map((await dump(run)).map(t => [t.name, t.rows]));
  return b.tables.filter(t => t.name !== 'people' && now.get(t.name) !== t.rows).map(t => t.name);
}
