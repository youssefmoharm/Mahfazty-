import 'server-only';
import { del, get, put } from '@vercel/blob';
import { sealBytes, unsealBytes } from '@/lib/backup';
import { KEEP_DAYS } from './backup';
import { asJob, asPerson } from './db';

export const MAX_BYTES = 1_500_000, PER_ASSET = 10;
const pathOf = (id: string) => `photos/${id}.mhfp`;
export type Refusal = 'type' | 'size' | 'asset' | 'many' | 'mine' | 'full';

/** Saves a photo in the person's records and an encrypted copy outside the database, or neither. */
export async function addPhoto(userId: string, assetId: string, data: Buffer): Promise<{ id: string } | { refused: Refusal }> {
  // The browser always sends JPEG. Anything else is not opened, stored or served.
  if (data.length < 100 || data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) return { refused: 'type' };
  if (data.length > MAX_BYTES) return { refused: 'size' };
  const refused = await asPerson(userId, async q => {
    if (!(await q('select 1 from app.assets where id = $1', [assetId])).rowCount) return 'asset';
    if (Number((await q('select count(*) as n from app.photos where asset_id = $1', [assetId])).rows[0]!.n) >= PER_ASSET) return 'many';
    const room = (await q<{ room: 'ok' | 'mine' | 'full' }>('select app.photo_room() as room')).rows[0]!.room; return room === 'ok' ? null : room;
  });
  if (refused) return { refused };
  const id = crypto.randomUUID();
  await put(pathOf(id), sealBytes(data, process.env.BACKUP_KEY), { access: 'private', contentType: 'application/octet-stream' });
  try {
    await asPerson(userId, async q => {
      await q('insert into app.photos (id, user_id, asset_id, bytes) values ($1, $2, $3, $4)', [id, userId, assetId, data.length]);
      await q('insert into app.photo_files (photo_id, user_id, data) values ($1, $2, $3)', [id, userId, data]);
    });
  } catch (e) { await del(pathOf(id)).catch(() => {}); throw e; }
  return { id };
}
/** The picture, only for its owner. After a restore the database has the list but no pictures, so each comes back from its copy when first opened. */
export async function readPhoto(userId: string, id: string): Promise<Buffer | null> {
  const row = await asPerson(userId, async q => (await q<{ data: Buffer | null }>('select f.data from app.photos p left join app.photo_files f on f.photo_id = p.id where p.id = $1', [id])).rows[0]);
  if (!row) return null;
  if (row.data) return row.data;
  const copy = await get(pathOf(id), { access: 'private' });
  if (copy?.statusCode !== 200) return null;
  const data = unsealBytes(Buffer.from(await new Response(copy.stream).arrayBuffer()), process.env.BACKUP_KEY);
  await asPerson(userId, q => q('insert into app.photo_files (photo_id, user_id, data) values ($1, $2, $3) on conflict do nothing', [id, userId, data]));
  return data;
}
/** Deletes copies whose photo was deleted longer ago than any backup reaches. */
export async function emptyTrash(): Promise<number> {
  const { rows } = await asJob(q => q<{ photo_id: string }>('select photo_id from app.photo_trash where deleted_at < now() - make_interval(days => $1) limit 500', [KEEP_DAYS]));
  if (!rows.length) return 0;
  await del(rows.map(r => pathOf(r.photo_id)));
  await asJob(q => q('delete from app.photo_trash where photo_id = any($1)', [rows.map(r => r.photo_id)]));
  return rows.length;
}
