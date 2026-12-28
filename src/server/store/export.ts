import 'server-only';
import type { Query } from '../db';

/** Every table that holds a person's records, and the order its rows are copied in. */
const TABLES = [['profiles', 'user_id'], ['assets', 'created_at'], ['liabilities', 'created_at'], ['certificates', 'asset_id'], ['circles', 'asset_id'], ['transactions', 'seq'], ['transaction_revisions', 'changed_at'], ['snapshots', 'on_date'], ['zakat', 'user_id'], ['goals', 'id'], ['photos', 'id'], ['price_alerts', 'id'], ['assistant', 'user_id'], ['chats', 'created_at'], ['chat_messages', 'id'], ['memories', 'created_at'], ['shares', 'id'], ['debt_plans', 'created_at'], ['leases', 'created_at'], ['reminders', 'on_date'], ['imports', 'created_at'], ['legacy', 'user_id'], ['sessions', 'created_at'], ['feedback', 'created_at'], ['checkup', 'user_id'], ['plans', 'created_at'], ['owed', 'created_at'], ['cars', 'created_at'], ['challenges', 'created_at'], ['telegram', 'user_id']] as const;
export async function exportAll(q: Query, userId: string): Promise<Record<string, unknown[]>> {
  const out: Record<string, unknown[]> = {};
  for (const [name, order] of TABLES) out[name] = (await q(`select * from app.${name} where user_id = $1 order by ${order}`, [userId])).rows;
  return out;
}
