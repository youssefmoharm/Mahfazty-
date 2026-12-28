import 'server-only';
import type { Snapshot } from '@/lib/types';
import type { Query } from '../db';

export async function loadSnapshots(q: Query, userId: string): Promise<Snapshot[]> {
  const { rows } = await q('select * from app.snapshots where user_id = $1 order by on_date', [userId]);
  return rows.map((s): Snapshot => ({ date: s.on_date, netWorth: s.net_worth, totalAssets: s.total_assets, totalLiabilities: s.total_liabilities, contributed: s.contributed, categories: s.categories, prices: s.prices, missing: s.missing }));
}
/** A day that already has a snapshot keeps it. */
export const addSnapshot = (q: Query, userId: string, s: Snapshot) => q(`insert into app.snapshots (user_id, on_date, net_worth, total_assets, total_liabilities, contributed, categories, prices, missing) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict do nothing`,
  [userId, s.date, s.netWorth, s.totalAssets, s.totalLiabilities, s.contributed, JSON.stringify(s.categories), JSON.stringify(s.prices), JSON.stringify(s.missing)]);
/** Everyone who has records and no snapshot for this day yet. */
export const peopleWithout = async (q: Query, date: string): Promise<string[]> => (await q<{ user_id: string }>(`select p.user_id from app.profiles p where exists (select from app.transactions t where t.user_id = p.user_id and t.deleted_at is null)
    and not exists (select from app.snapshots s where s.user_id = p.user_id and s.on_date = $1)`, [date])).rows.map(r => r.user_id);
