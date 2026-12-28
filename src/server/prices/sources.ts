import 'server-only';
import type { D } from '@/lib/ledger';
import { pricesOf } from '../day-prices';
import type { Quote } from '../store/market';
import { readHourly, readMetal, readRates, type Rates } from './readers';

async function get(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'price-updater/1.0', ...headers }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}

export const dailyRates = async (): Promise<Rates> => readRates(await get('https://open.er-api.com/v6/latest/USD'));
export const hourlyRates = async (): Promise<Rates> => readHourly(await get('https://api.exchangerate.fun/latest?base=USD'));

/** Gives a metal's price in pounds from the dollar rate, or null when it has none right now. Another source is one more line in METALS. */
export type MetalSource = (usd: D) => Promise<Quote | null>;
const gold: MetalSource = async usd => readMetal('gold', await get('https://api.metalcharts.org/v1/gold'), usd);
const silver: MetalSource = async usd => {
  const key = process.env.METALCHARTS_API_KEY;
  // Live silver needs a free MetalCharts key. Without one, its price comes once a day with the day's prices.
  if (!key) return dailySilver();
  const b = await get('https://api.metalcharts.org/v1/prices', { authorization: `Bearer ${key}` }) as { data?: { XAG?: object }; timestamp?: string };
  return readMetal('silver', { timestamp: b.timestamp, ...b.data?.XAG }, usd);
};
async function dailySilver(): Promise<Quote | null> {
  const date = new Date().toISOString().slice(0, 10), day = await pricesOf(date);
  return day?.source === 'currency-api' && day.prices.silver ? { symbol: 'silver', price: day.prices.silver, source: day.source, observedAt: new Date(`${date}T00:00:00Z`) } : null;
}
export const METALS: MetalSource[] = [gold, silver];
