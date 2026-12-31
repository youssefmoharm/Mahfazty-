import 'server-only';
import type { Query } from '../db';

export const hasImport = async (q: Query, id: string) => !!(await q('select from app.imports where id = $1', [id])).rowCount;
export const addImport = (q: Query, userId: string, id: string, assets: string[]) => q('insert into app.imports (id, user_id, assets) values ($1, $2, $3)', [id, userId, assets]);
/** The assets one import added, or null when there is no such import. */
export const importedAssets = async (q: Query, userId: string, id: string): Promise<string[] | null> => (await q<{ assets: string[] }>('select assets from app.imports where id = $1 and user_id = $2', [id, userId])).rows[0]?.assets ?? null;
export const removeImport = (q: Query, userId: string, id: string) => q('delete from app.imports where id = $1 and user_id = $2', [id, userId]);
export const recentImports = async (q: Query): Promise<{ id: string; assets: string[]; at: Date }[]> => (await q('select id, assets, created_at from app.imports order by created_at desc limit 20')).rows.map(r => ({ id: r.id, assets: r.assets, at: r.created_at }));
