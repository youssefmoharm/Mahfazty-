import 'server-only';
import { D } from '@/lib/ledger';
import { CURRENCIES } from '@/lib/types';
import type { Quote } from '../store/market';

// Turns what each provider sends into prices, and refuses anything that does not look right. Nothing here touches the network.
const OUNCE = '31.1034768';
/** Pounds per unit of each currency, and the dollar rate they were worked out from. */
export interface Rates { quotes: Quote[]; usd: D }
const positive = (x: unknown, what: string) => {
  if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) throw new Error(`${what} is missing or not a price`);
  return new D(x);
};
const moment = (x: string | number) => {
  const d = new Date(x);
  if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 36e5) throw new Error('A provider sent an impossible time');
  return d;
};
const inPounds = (rates: Record<string, number>, usd: D, source: string, at: Date): Quote[] => CURRENCIES.filter(c => c !== 'EGP').map(c => ({ symbol: c, price: usd.div(positive(c === 'USD' ? 1 : rates[c], c)).toFixed(6), source, observedAt: at }));

/** From ExchangeRate-API's open daily rates. */
export function readRates(body: unknown): Rates & { at: Date } {
  const b = body as { result?: string; rates?: Record<string, number>; time_last_update_unix?: number };
  if (b.result !== 'success' || !b.rates || !b.time_last_update_unix) throw new Error('ExchangeRate-API sent no rates');
  const usd = positive(b.rates.EGP, 'The pound rate'), at = moment(b.time_last_update_unix * 1000);
  return { quotes: inPounds(b.rates, usd, 'ExchangeRate-API', at), usd, at };
}
/** The same from exchangerate.fun, which publishes every hour. */
export function readHourly(body: unknown): Rates & { at: Date } {
  const b = body as { base?: string; timestamp?: number; rates?: Record<string, number> };
  if (b.base !== 'USD' || !b.rates || !b.timestamp) throw new Error('exchangerate.fun sent no rates');
  const usd = positive(b.rates.EGP, 'The hourly pound rate'), at = moment(b.timestamp * 1000);
  return { quotes: inPounds(b.rates, usd, 'exchangerate.fun', at), usd, at };
}
/** Hourly rates are kept only where they agree with the daily ones to within 5%. Two sources rarely go wrong together. */
export const agreeing = (hourly: Quote[], daily: Quote[]) => hourly.filter(h => { const d = daily.find(x => x.symbol === h.symbol); return d && new D(h.price).div(d.price).minus(1).abs().lt(0.05); });

/** Pounds per gram of pure metal, from a world price in dollars per troy ounce. */
export function readMetal(symbol: 'gold' | 'silver', body: unknown, usd: D): Quote {
  const b = body as { price?: number; currency?: string; unit?: string; timestamp?: string };
  if ((b.currency && b.currency !== 'USD') || (b.unit && b.unit !== 'toz') || !b.timestamp) throw new Error(`MetalCharts sent ${symbol} in an unexpected form`);
  return { symbol, price: positive(b.price, symbol).div(OUNCE).times(usd).toFixed(6), source: 'MetalCharts', observedAt: moment(b.timestamp) };
}
