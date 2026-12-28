import 'server-only';
import { BLANK, readMix, type Checkup } from '@/lib/checkup';
import type { Query } from '../db';

export async function loadCheckup(q: Query, userId: string): Promise<Checkup> {
  const r = (await q('select * from app.checkup where user_id = $1', [userId])).rows[0];
  return r ? { monthly: r.monthly, months: r.months, mix: readMix(r.mix), drift: r.drift } : BLANK;
}
export const saveSpending = (q: Query, userId: string, x: Pick<Checkup, 'monthly' | 'months'>) => q('insert into app.checkup (user_id, monthly, months) values ($1, $2, $3) on conflict (user_id) do update set monthly = $2, months = $3', [userId, x.monthly, x.months]);
export const saveMix = (q: Query, userId: string, x: Pick<Checkup, 'mix' | 'drift'>) => q('insert into app.checkup (user_id, mix, drift) values ($1, $2, $3) on conflict (user_id) do update set mix = $2, drift = $3', [userId, JSON.stringify(x.mix), x.drift]);
export const clearMix = (q: Query, userId: string) => q('update app.checkup set mix = null where user_id = $1', [userId]);
