import 'server-only';
import type { SharedRecords } from '@/lib/family';
import { asGuest, type Query } from './db';

export interface Share { id: string; email: string; assets: string[]; accepted: boolean; date: Date }
export interface Invitation { id: string; owner: string; accepted: boolean }
export const loadShares = async (q: Query, userId: string): Promise<Share[]> => (await q('select id, email, assets, viewer_id is not null as accepted, created_at from app.shares where user_id = $1 order by created_at', [userId])).rows.map(r => ({ id: r.id, email: r.email, assets: r.assets, accepted: r.accepted, date: r.created_at }));
type Guest = { id: string; email: string };
export const myInvitations = async (me: Guest): Promise<Invitation[]> => (await asGuest(me, q => q('select id, owner_name, accepted from app.my_invitations()'))).rows.map(r => ({ id: r.id, owner: r.owner_name, accepted: r.accepted }));
/** Null unless this person accepted the share and the owner has not stopped it. */
export const sharedRecords = async (me: Guest, id: string): Promise<SharedRecords | null> => (await asGuest(me, q => q<{ r: SharedRecords | null }>('select app.shared_records($1) as r', [id]))).rows[0]!.r;
