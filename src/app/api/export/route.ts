import { requirePerson } from '@/server/auth';
import { asPerson } from '@/server/db';
import { exportAll } from '@/server/store/export';
import { today } from '@/lib/i18n';

export async function GET() {
  const { id } = await requirePerson();
  const copy = { exportedAt: new Date().toISOString(), ...await asPerson(id, q => exportAll(q, id)) };
  return new Response(JSON.stringify(copy, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="mahfazty-${today()}.json"`, 'cache-control': 'no-store' } });
}
