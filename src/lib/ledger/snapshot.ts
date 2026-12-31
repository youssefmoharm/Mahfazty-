// A stored record of one day's totals, and the change since one.
import type { Category, CategorySnapshot, Market, Portfolio, Snapshot } from '../types';
import { D, ZERO } from './money';
import { calculate, type Totals } from './totals';

/** A record of one day's totals. Snapshots are stored and never rebuilt from later prices. */
export function snapshot(p: Portfolio, market: Market, date: string): Snapshot {
  const t = calculate(p, market, date), cats = new Map<Category, { value: D; put: D; income: D }>();
  for (const h of t.holdings) {
    const c = cats.get(h.asset.category) ?? { value: ZERO, put: ZERO, income: ZERO };
    c.value = c.value.plus(h.value ?? 0); c.put = c.put.plus(h.position.put); c.income = c.income.plus(h.position.income).minus(h.position.fees);
    cats.set(h.asset.category, c);
  }
  const categories = Object.fromEntries([...cats].map(([k, c]) => [k, { value: c.value.toFixed(2), put: c.put.toFixed(2), income: c.income.toFixed(2) } satisfies CategorySnapshot]));
  return {
    date, netWorth: t.netWorth.toFixed(2), totalAssets: t.totalAssets.toFixed(2), totalLiabilities: t.totalLiabilities.toFixed(2),
    contributed: t.ledger.contributed.toFixed(2), categories,
    prices: Object.fromEntries(Object.entries(market).map(([k, m]) => [k, m.price])), missing: t.missing.map(m => m.name),
  };
}

export interface Change { from: string; total: D; added: D; rest: D; percent: D | null }

/**
 * Splits the change since a snapshot into money added and everything else. Comparing the two running
 * totals of money added means a transaction entered late, for a day before the snapshot, still counts as money and not as a gain.
 */
export function changeSince(s: Snapshot, now: Totals): Change {
  const start = new D(s.netWorth), total = now.netWorth.minus(start), added = now.ledger.contributed.minus(s.contributed);
  return { from: s.date, total, added, rest: total.minus(added), percent: start.gt(0) ? total.div(start).times(100) : null };
}

/** The latest snapshot on or before a date, but not one so old that it answers a different question. */
export function snapshotNear(all: Snapshot[], date: string, slackDays: number): Snapshot | null {
  const oldest = new Date(Date.parse(date) - slackDays * 864e5).toISOString().slice(0, 10);
  return all.reduce<Snapshot | null>((best, s) => (s.date <= date && s.date >= oldest && (!best || s.date > best.date) ? s : best), null);
}
