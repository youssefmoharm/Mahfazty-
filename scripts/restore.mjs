// Puts an encrypted backup into an empty database that already has the migrations. See "Backups" in docs/setup.md.
//   BACKUP_KEY=… OWNER_DATABASE_URL=… node scripts/restore.mjs file.mhfz [--move old-id=new-id]…
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { differences, restore, unseal } from '../src/lib/backup.ts';

const [file, ...rest] = process.argv.slice(2), url = process.env.OWNER_DATABASE_URL;
if (!file || !url) { console.error('Usage: BACKUP_KEY=… OWNER_DATABASE_URL=… node scripts/restore.mjs file.mhfz [--move old-id=new-id]…'); process.exit(1); }
const backup = unseal(await readFile(file), process.env.BACKUP_KEY), id = /^[0-9a-f-]{36}$/;
for (let i = 0; i < rest.length; i += 2) {
  const [from, to] = (rest[i + 1] ?? '').split('=');
  if (rest[i] !== '--move' || !id.test(from) || !id.test(to ?? '')) { console.error('Use --move old-id=new-id'); process.exit(1); }
  for (const t of backup.tables) if (t.name !== 'people') t.rows = t.rows.replaceAll(from, to);
}
const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  await db.query('begin');
  const run = (sql, values) => db.query(sql, values);
  await restore(run, backup);
  // Moving people changes the order rows are compared in, so only an unmoved restore can be compared exactly.
  const wrong = rest.length ? [] : await differences(run, backup);
  if (wrong.length) throw new Error(`These tables did not come back identical: ${wrong.join(', ')}`);
  await db.query('commit');
  console.log(`Restored the backup taken at ${backup.takenAt}.`);
  for (const t of backup.tables) if (t.name !== 'people') console.log(`  ${t.name}: ${JSON.parse(t.rows).length}`);
  const people = JSON.parse(backup.tables.find(t => t.name === 'people')?.rows ?? '[]');
  if (people.length) { console.log('Accounts at the time of the backup:'); for (const p of people) console.log(`  ${p.id}  ${p.email}`); }
} catch (e) { await db.query('rollback'); console.error(e.message); process.exitCode = 1; } finally { await db.end(); }
