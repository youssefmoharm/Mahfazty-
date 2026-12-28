import 'server-only';
import { DEFAULTS, type ZakatRules } from '@/lib/zakat';
import type { Query } from '../db';

export async function loadZakat(q: Query, userId: string): Promise<ZakatRules> {
  const r = (await q('select * from app.zakat where user_id = $1', [userId])).rows[0];
  return r ? { nisab: r.nisab, year: r.year, jewellery: r.jewellery, savings: r.savings, debts: r.debts, dates: r.dates, since: r.since, picks: r.picks } : DEFAULTS;
}
export const saveZakat = (q: Query, userId: string, r: ZakatRules) => q(`insert into app.zakat (user_id, nisab, year, jewellery, savings, debts, dates, since, picks) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      on conflict (user_id) do update set nisab = $2, year = $3, jewellery = $4, savings = $5, debts = $6, dates = $7, since = $8, picks = $9`, [userId, r.nisab, r.year, r.jewellery, r.savings, r.debts, r.dates, r.since, JSON.stringify(r.picks)]);
