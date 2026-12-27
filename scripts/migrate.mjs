// Applies each file in db/migrations once, in order. Uses OWNER_DATABASE_URL, which the app itself never sees.
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

const url = process.env.OWNER_DATABASE_URL;
if (!url) { console.error('Set OWNER_DATABASE_URL to the database owner’s connection string.'); process.exit(1); }
const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  await db.query('create table if not exists public.migrations (name text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await db.query('select name from public.migrations')).rows.map(r => r.name));
  const dir = new URL('../db/migrations/', import.meta.url);
  for (const name of (await readdir(dir)).filter(f => f.endsWith('.sql')).sort()) {
    if (done.has(name)) continue;
    await db.query('begin');
    try {
      await db.query(await readFile(new URL(name, dir), 'utf8'));
      await db.query('insert into public.migrations (name) values ($1)', [name]);
      await db.query('commit');
      console.log(`Applied ${name}`);
    } catch (e) { await db.query('rollback'); throw e; }
  }
  console.log('Database is up to date.');
} finally { await db.end(); }
