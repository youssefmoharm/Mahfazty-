import 'server-only';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { get, put } from '@vercel/blob';
import pg from 'pg';
import { differences, dump, restore, seal, unseal, type Backup } from '@/lib/backup';
import { asJob } from './db';

/** Days a backup is kept. The privacy text in Settings states this number. */
export const KEEP_DAYS = 60;

/** Stores an encrypted copy of every record in private storage outside the database, and reads it back before calling it done. */
export async function backUp(now = new Date()) {
  const tables = await asJob(dump), file = seal({ format: 1, takenAt: now.toISOString(), tables }, process.env.BACKUP_KEY);
  const path = `backups/${now.toISOString().replace(/:/g, '-')}.mhfz`;
  await put(path, file, { access: 'private', contentType: 'application/octet-stream', ttlDays: KEEP_DAYS });
  const kept = await get(path, { access: 'private', useCache: false });
  if (kept?.statusCode !== 200) throw new Error('The backup could not be read back');
  const copy = Buffer.from(await new Response(kept.stream).arrayBuffer());
  if (!copy.equals(file)) throw new Error('The stored backup differs from what was sent');
  await asJob(q => q('insert into app.backups (path, bytes) values ($1, $2)', [path, file.length]));
  // Once a week, prove that the stored file really brings everything back.
  const url = process.env.RESTORE_TEST_DATABASE_URL;
  const due = url && (await asJob(q => q("select 1 from app.backups where restored_at > now() - interval '6 days 12 hours' limit 1"))).rowCount === 0;
  if (due) {
    await rehearse(unseal(copy, process.env.BACKUP_KEY), url);
    await asJob(q => q('update app.backups set restored_at = now() where path = $1', [path]));
  }
  return { bytes: file.length, rehearsed: !!due };
}

/**
 * Restores a backup into a separate, empty database, compares every row, and undoes it all. Nobody's records stay behind
 * there, and the tables are built from the current migrations each time.
 */
export async function rehearse(b: Backup, connectionString: string) {
  const c = new pg.Client({ connectionString });
  await c.connect();
  try {
    await c.query('begin');
    const dir = join(process.cwd(), 'db/migrations');
    for (const name of (await readdir(dir)).filter(f => f.endsWith('.sql')).sort()) await c.query(await readFile(join(dir, name), 'utf8'));
    const run = (sql: string, values?: unknown[]) => c.query(sql, values);
    await restore(run, b);
    const wrong = await differences(run, b);
    if (wrong.length) throw new Error(`Restoring a backup changed: ${wrong.join(', ')}`);
  } finally { await c.query('rollback').catch(() => {}); await c.end(); }
}
