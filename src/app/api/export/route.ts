import { requirePerson } from '@/server/auth';
import { asPerson } from '@/server/db';
import { today } from '@/lib/i18n';

export async function GET() {
  const { id } = await requirePerson();
  const copy = await asPerson(id, async q => {
    const out: Record<string, unknown> = { exportedAt: new Date().toISOString() };
    for (const [name, order] of [['profiles', 'user_id'], ['assets', 'created_at'], ['liabilities', 'created_at'], ['certificates', 'asset_id'], ['circles', 'asset_id'], ['transactions', 'seq'], ['transaction_revisions', 'changed_at'], ['snapshots', 'on_date'], ['zakat', 'user_id'], ['goals', 'id'], ['photos', 'id'], ['price_alerts', 'id'], ['assistant', 'user_id'], ['chats', 'created_at'], ['chat_messages', 'id'], ['memories', 'created_at'], ['shares', 'id'], ['debt_plans', 'created_at'], ['leases', 'created_at'], ['reminders', 'on_date'], ['imports', 'created_at'], ['legacy', 'user_id'], ['sessions', 'created_at'], ['feedback', 'created_at'], ['checkup', 'user_id'], ['plans', 'created_at'], ['owed', 'created_at'], ['cars', 'created_at'], ['challenges', 'created_at'], ['telegram', 'user_id']] as const) {
      out[name] = (await q(`select * from app.${name} where user_id = $1 order by ${order}`, [id])).rows;
    }
    return out;
  });
  return new Response(JSON.stringify(copy, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="mahfazty-${today()}.json"`, 'cache-control': 'no-store' } });
}
