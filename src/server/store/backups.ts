import 'server-only';
import type { Query } from '../db';

export const lastBackup = async (q: Query) => (await q<{ taken: Date | null; restored: Date | null }>('select max(taken_at) as taken, max(restored_at) as restored from app.backups')).rows[0]!;
export const addBackup = (q: Query, path: string, bytes: number) => q('insert into app.backups (path, bytes) values ($1, $2)', [path, bytes]);
export const markRestored = (q: Query, path: string) => q('update app.backups set restored_at = now() where path = $1', [path]);
/** Whether no backup was restored as a test in the past week. */
export const rehearsalDue = async (q: Query) => (await q("select 1 from app.backups where restored_at > now() - interval '6 days 12 hours' limit 1")).rowCount === 0;
