import { fromSchedule } from '@/server/cron';
import { checkPriceAlerts } from '@/server/price-alerts';
import { fillDays, refreshPrices } from '@/server/prices';

export const maxDuration = 60;

/** Runs every hour: the latest prices first, then past days the charts still need. */
export async function GET(request: Request) {
  if (!fromSchedule(request)) return new Response('Not allowed', { status: 401 });
  const prices = await refreshPrices(), alerts = await checkPriceAlerts().catch(e => { console.error('Price alerts were not checked:', e instanceof Error ? e.message : e); return null; }), days = await fillDays();
  return Response.json({ prices, alerts, days }, { status: prices.saved.length ? 200 : 500 });
}
