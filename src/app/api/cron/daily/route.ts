import { timingSafeEqual } from 'node:crypto';
import { refreshPrices, takeSnapshots } from '@/server/prices';

export const maxDuration = 60;

/** Runs every evening in Cairo: fresh prices first, then one record of the day for each person. Vercel sends CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET, sent = Buffer.from(request.headers.get('authorization') ?? ''), want = Buffer.from(`Bearer ${secret}`);
  if (!secret || sent.length !== want.length || !timingSafeEqual(sent, want)) return new Response('Not allowed', { status: 401 });
  const prices = await refreshPrices(), snapshots = await takeSnapshots();
  return Response.json({ prices, snapshots }, { status: snapshots.failed ? 500 : 200 });
}
