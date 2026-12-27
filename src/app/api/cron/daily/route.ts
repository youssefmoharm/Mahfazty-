import { fromSchedule } from '@/server/cron';
import { emptyTrash } from '@/server/photos';
import { refreshPrices, takeSnapshots } from '@/server/prices';

export const maxDuration = 60;

/** Runs every evening in Cairo: fresh prices first, then one record of the day for each person. */
export async function GET(request: Request) {
  if (!fromSchedule(request)) return new Response('Not allowed', { status: 401 });
  const prices = await refreshPrices(), snapshots = await takeSnapshots();
  await emptyTrash().catch(e => console.error('Old photo copies were not deleted:', e instanceof Error ? e.message : e));
  return Response.json({ prices, snapshots }, { status: snapshots.failed ? 500 : 200 });
}
