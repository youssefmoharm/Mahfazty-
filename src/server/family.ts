import 'server-only';
import type { SharedRecords } from '@/lib/family';
import { asGuest } from './db';

export interface Invitation { id: string; owner: string; accepted: boolean }
type Guest = { id: string; email: string };
export const myInvitations = async (me: Guest): Promise<Invitation[]> => (await asGuest(me, q => q('select id, owner_name, accepted from app.my_invitations()'))).rows.map(r => ({ id: r.id, owner: r.owner_name, accepted: r.accepted }));
/** Null unless this person accepted the share and the owner has not stopped it. */
export const sharedRecords = async (me: Guest, id: string): Promise<SharedRecords | null> => (await asGuest(me, q => q<{ r: SharedRecords | null }>('select app.shared_records($1) as r', [id]))).rows[0]!.r;
