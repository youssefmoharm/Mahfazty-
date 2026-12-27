import { fromSchedule } from '@/server/cron';
import { fillDays, refreshPrices } from '@/server/prices';

export const maxDuration = 60;

/** Runs every hour: the latest prices first, then past days the charts still need. */
export async function GET(request: Request) {
  if (!fromSchedule(request)) return new Response('Not allowed', { status: 401 });
  const prices = await refreshPrices(), days = await fillDays();
  return Response.json({ prices, days }, { status: prices.saved.length ? 200 : 500 });
}
