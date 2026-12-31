import { fromSchedule } from '@/server/cron';
import { refreshInflation } from '@/server/inflation';
import { emptyTrash } from '@/server/photos';
import { refreshPrices } from '@/server/prices';
import { takeSnapshots } from '@/server/snapshots';

export const maxDuration = 60;

/** Runs every evening in Cairo: fresh prices first, then one record of the day for each person. */
export async function GET(request: Request) {
  if (!fromSchedule(request)) return new Response('Not allowed', { status: 401 });
  const prices = await refreshPrices(), snapshots = await takeSnapshots();
  await emptyTrash().catch(e => console.error('Old photo copies were not deleted:', e instanceof Error ? e.message : e));
  const inflation = await refreshInflation();
  return Response.json({ prices, snapshots, inflation }, { status: snapshots.failed ? 500 : 200 });
}
