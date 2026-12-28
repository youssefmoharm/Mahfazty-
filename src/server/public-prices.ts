import 'server-only';
import type { Market } from '@/lib/types';
import { asJob } from './db';
import { loadMarket } from './store/market';

let kept: { at: number; market: Market } | null = null;
/** Market prices for a page anyone can open, read from the database at most once in ten minutes however many people come. Null when they cannot be read. */
export async function publicPrices(): Promise<Market | null> {
  if (kept && Date.now() - kept.at < 10 * 60_000) return kept.market;
  try { const market = await asJob(loadMarket); kept = { at: Date.now(), market }; return market.gold && market.USD ? market : null; }
  catch (e) { console.error('Prices for the demo could not be read', e instanceof Error ? e.message : e); return null; }
}
