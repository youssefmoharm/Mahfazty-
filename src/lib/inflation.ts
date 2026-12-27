// What a gain is worth once prices in Egypt have risen, and what the same money would have become in gold or dollars.
import { D, type Totals } from './ledger';
import { flows } from './history';
import { shiftDay } from './i18n';
import type { DayPrices, Market, MarketSymbol, Portfolio } from './types';

export interface CpiPoint { source: 'IMF' | 'World Bank'; month: string; value: string }
export interface Cpi { source: CpiPoint['source']; first: string; last: string; monthly: boolean; now: D; /** The price level on a day, or null before the first record. After the last record it stays where it was. */ on: (day: string) => D | null }

/** Monthly figures when there are enough of them, and yearly averages otherwise. */
export function cpiOf(points: CpiPoint[]): Cpi | null {
  const of = (s: CpiPoint['source']) => points.filter(p => p.source === s).map(p => ({ month: p.month, value: new D(p.value) })).sort((a, b) => a.month.localeCompare(b.month));
  const imf = of('IMF'), monthly = imf.length >= 13, list = monthly ? imf : of('World Bank');
  if (list.length < 2) return null;
  const on = (day: string) => {
    const at = list.filter(p => p.month <= day).at(-1), next = list.find(p => p.month > day);
    if (!at) return null;
    if (monthly || !next) return at.value;
    // Between two yearly averages, prices are taken to have risen at a steady rate.
    const part = (Date.parse(day) - Date.parse(at.month)) / (Date.parse(next.month) - Date.parse(at.month));
    return at.value.times(next.value.div(at.value).pow(part));
  };
  return { source: monthly ? 'IMF' : 'World Bank', first: list[0]!.month, last: list.at(-1)!.month, monthly, now: list.at(-1)!.value, on };
}
/** Percent prices rose over the last twelve months on record. */
export const lastYear = (c: Cpi) => { const then = c.on(shiftDay(c.last, -365)); return then ? c.now.div(then).minus(1).times(100) : null; };

export interface Real { value: D; paid: D; /** The same money in today's pounds. */ needed: D; nominal: D; real: D; gold: D | null; usd: D | null }
type Days = Map<string, DayPrices['prices']>;
const priceOn = (s: MarketSymbol, day: string, days: Days, market: Market, today: string) => {
  if (day >= today) return market[s] ? new D(market[s]!.price) : null;
  for (let back = 0; back < 5; back++) { const p = days.get(shiftDay(day, -back))?.[s]; if (p) return new D(p); }
  return null;
};
/** Null when some of the money moved before prices were recorded. */
export function realReturn(moves: { date: string; amount: D }[], value: D, c: Cpi, days: Days, market: Market, today: string): Real | null {
  let paid = new D(0), needed = new D(0), gold: D | null = new D(0), usd: D | null = new D(0);
  for (const m of moves) {
    const level = c.on(m.date); if (!level) return null;
    paid = paid.plus(m.amount); needed = needed.plus(m.amount.times(c.now).div(level));
    const g = priceOn('gold', m.date, days, market, today), u = priceOn('USD', m.date, days, market, today);
    gold = gold && g ? gold.plus(m.amount.div(g)) : null; usd = usd && u ? usd.plus(m.amount.div(u)) : null;
  }
  const now = (q: D | null, s: MarketSymbol) => (q && market[s] ? q.times(market[s]!.price) : null);
  return { value, paid, needed, nominal: value.minus(paid), real: value.minus(needed), gold: now(gold, 'gold'), usd: now(usd, 'USD') };
}
export function realReturns(p: Portfolio, totals: Totals, c: Cpi, days: Days, market: Market, today: string) {
  const all = flows(p), lines: { id: string; name: string; r: Real }[] = [], left: string[] = [];
  for (const h of totals.holdings) {
    if (h.asset.category === 'cash' && h.asset.currency === 'EGP') continue;
    const moves = all.get(h.asset.id), r = moves && h.value && h.position.cost !== null ? realReturn(moves, h.value, c, days, market, today) : null;
    if (r) lines.push({ id: h.asset.id, name: h.asset.name, r }); else if (h.position.quantity.gt(0)) left.push(h.asset.name);
  }
  const add = (k: 'gold' | 'usd') => lines.reduce<D | null>((s, l) => (s && l.r[k] ? s.plus(l.r[k]!) : null), new D(0)), sum = (k: 'value' | 'paid' | 'needed' | 'nominal' | 'real') => lines.reduce((s, l) => s.plus(l.r[k]), new D(0));
  const total: Real | null = lines.length ? { value: sum('value'), paid: sum('paid'), needed: sum('needed'), nominal: sum('nominal'), real: sum('real'), gold: add('gold'), usd: add('usd') } : null;
  const pounds = totals.holdings.filter(h => h.asset.category === 'cash' && h.asset.currency === 'EGP').reduce((s, h) => s.plus(h.value ?? 0), new D(0)), year = lastYear(c);
  // What today's pounds would have bought a year ago, less what they buy now, in today's prices.
  const melted = year && pounds.gt(0) ? pounds.times(year).div(100) : null;
  return { lines, left, total, pounds, melted, year };
}
