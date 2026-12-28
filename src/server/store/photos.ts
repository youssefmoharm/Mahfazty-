import 'server-only';
import type { Query } from '../db';

/** The list of an asset's photos. The pictures themselves are kept and opened in `server/photos`. */
export const photosOf = async (q: Query, assetId: string): Promise<{ id: string; at: Date }[]> => (await q('select id, created_at from app.photos where asset_id = $1 order by created_at, id', [assetId])).rows.map(r => ({ id: r.id, at: r.created_at }));
export const removePhoto = async (q: Query, id: string) => !!(await q('delete from app.photos where id = $1', [id])).rowCount;
