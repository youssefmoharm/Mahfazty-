import 'server-only';
import type { Query } from '../db';

export interface Share { id: string; email: string; assets: string[]; accepted: boolean; date: Date }
export const loadShares = async (q: Query, userId: string): Promise<Share[]> => (await q('select id, email, assets, viewer_id is not null as accepted, created_at from app.shares where user_id = $1 order by created_at', [userId])).rows.map(r => ({ id: r.id, email: r.email, assets: r.assets, accepted: r.accepted, date: r.created_at }));
export const sharesWith = async (q: Query, email: string) => !!(await q('select 1 from app.shares where email = $1', [email])).rowCount;
export const countShares = async (q: Query) => Number((await q('select count(*) as n from app.shares')).rows[0]!.n);
export const addShare = (q: Query, userId: string, s: { id: string; owner: string; email: string; assets: string[]; consent: string }) => q('insert into app.shares (id, user_id, owner_name, email, assets, agreed_text) values ($1, $2, $3, $4, $5, $6)', [s.id, userId, s.owner, s.email, s.assets, s.consent]);
export const removeShare = async (q: Query, id: string) => !!(await q('delete from app.shares where id = $1', [id])).rowCount;
/** What someone invited does with an invitation. False when it is no longer there. */
export const acceptShare = async (q: Query, id: string) => (await q<{ ok: boolean }>('select app.accept_share($1) as ok', [id])).rows[0]!.ok;
export const leaveShare = async (q: Query, id: string) => (await q<{ ok: boolean }>('select app.leave_share($1) as ok', [id])).rows[0]!.ok;
