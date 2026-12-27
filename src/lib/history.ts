// What holdings were worth on past days, worked out from the transactions and the prices published on those days.
// A day without a published price is left out and marked, never filled in from its neighbours.
import { D, isPound, replay, value, type Ledger } from './ledger';
import { shiftDay } from './i18n';
import type { Asset, DayPrices, Market, Portfolio } from './types';

export interface DayPoint {
  date: string;
  /** Pounds: what is still held was worth, the person's own money still in it, and the difference. */
  value: D; paid: D; profit: D;
  /** At least one day since the previous point has no price. */
  gap: boolean;
}
export interface History {
  assets: Map<string, DayPoint[]>;
  all: DayPoint[];
  /** Assets left out of `all` because nobody entered what they cost. */
  left: Asset[];
}
const ZERO = new D(0);

/** Every day of the past year, and one day a week before that. */
export function daysOf(first: string, today: string): string[] {
  const out: string[] = [];
  for (let d = today; d > first; d = shiftDay(d, d > shiftDay(today, -366) ? -1 : -7)) out.push(d);
  return [first, ...out.reverse()].filter((d, i, a) => d !== a[i - 1]);
}

export function history(p: Portfolio, days: Map<string, DayPrices['prices']>, market: Market, today: string): History {
  // An asset someone already had counts from the day it was bought, not the day it was typed in.
  const bought = new Map(p.assets.map(a => [a.id, a.acquiredOn]));
  const live = p.transactions.filter(x => !x.deletedAt), txs = live.map(x => { const on = x.type === 'open' ? bought.get(x.assetId!) : null; return on && on < x.date ? { ...x, date: on } : x; });
  const moved: Portfolio = { ...p, transactions: txs }, starts = [...new Set(txs.map(x => x.date))].sort();
  const assets = new Map<string, DayPoint[]>();
  if (!starts.length) return { assets, all: [], left: [] };

  const ledgers = new Map<string, Ledger>();
  /** The records only change on days with a transaction, so each stretch between two of them is replayed once. */
  const ledgerAt = (d: string) => {
    let last = starts[0]!; for (const s of starts) { if (s > d) break; last = s; }
    return ledgers.get(last) ?? ledgers.set(last, replay(moved, last)).get(last)!;
  };
  // Prices the person typed, on the day they typed them.
  const typed = new Map(p.assets.map(a => [a.id, live.filter(x => x.assetId === a.id && (x.type === 'open' || x.type === 'value') && x.price).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : x.seq - y.seq))]));
  const marketOn = (d: string): Market => d === today ? market : Object.fromEntries(Object.entries(days.get(d) ?? {}).map(([k, price]) => [k, { price, source: '', observedAt: d }]));

  /** One holding on one day; null when a price is missing, undefined when it was not held yet. */
  const at = (a: Asset, d: string, m: Market): Omit<DayPoint, 'date' | 'gap'> | null | undefined => {
    const pos = ledgerAt(d).positions.get(a.id)!;
    if (!pos.count) return undefined;
    const earned = pos.realised.plus(pos.income).minus(pos.fees);
    // Pounds neither gain nor lose, so only interest and fees count.
    if (isPound(a)) return { value: ZERO, paid: earned.neg(), profit: earned };
    if (pos.cost === null) return null;
    let worth: D | null;
    if (a.priceMode === 'market' || a.category === 'savings') worth = value(a, pos, m).value;
    else {
      const price = typed.get(a.id)!.filter(x => x.date <= d).at(-1);
      // Before the first price anyone typed, what was paid is the only price there is.
      worth = price ? value(a, { ...pos, entered: { price: new D(price.price!), date: price.date } }, m).value : pos.cost;
    }
    return worth && { value: worth, paid: pos.cost.minus(earned), profit: worth.minus(pos.cost).plus(earned) };
  };

  const end = ledgerAt(today), left = p.assets.filter(a => !isPound(a) && end.positions.get(a.id)!.count > 0 && (end.positions.get(a.id)!.cost === null || txs.some(x => x.type === 'open' && x.assetId === a.id && x.cost === null)));
  const counted = p.assets.filter(a => end.positions.get(a.id)!.count > 0 && !left.includes(a)), all: DayPoint[] = [], dates = daysOf(starts[0]!, today);
  let hole = false; const holes = new Set<string>();
  for (const d of dates) {
    const m = marketOn(d);
    let sum: Omit<DayPoint, 'date' | 'gap'> | null = { value: ZERO, paid: ZERO, profit: ZERO }, any = false;
    for (const a of counted) {
      const x = at(a, d, m);
      if (x === undefined) continue;
      any = true;
      if (x === null) { sum = null; holes.add(a.id); continue; }
      if (sum) sum = { value: sum.value.plus(x.value), paid: sum.paid.plus(x.paid), profit: sum.profit.plus(x.profit) };
      if (isPound(a)) continue;
      const list = assets.get(a.id) ?? assets.set(a.id, []).get(a.id)!;
      // A price that is typed is only known on the days it was typed, so nothing is drawn in between.
      if (a.priceMode === 'manual' && a.category !== 'savings' && d !== today && !txs.some(y => y.assetId === a.id && y.date === d) && !typed.get(a.id)!.some(y => y.date === d)) { holes.add(a.id); continue; }
      list.push({ date: d, ...x, gap: list.length > 0 && holes.delete(a.id) }); holes.delete(a.id);
    }
    if (!any) continue;
    if (sum) { all.push({ date: d, ...sum, gap: all.length > 0 && hole }); hole = false; } else hole = true;
  }
  // Holdings that are all pounds have no gain or loss to draw.
  return { assets, all: counted.some(a => !isPound(a)) ? all : [], left };
}
/** The point nearest before a day, or the first one there is. */
export const pointAt = (list: DayPoint[], date: string) => list.filter(x => x.date <= date).at(-1) ?? list[0] ?? null;

/** The person's own money going into (+) and out of (−) each asset that has a known cost, on the days it moved. Income received counts as money out. */
export function flows(p: Portfolio): Map<string, { date: string; amount: D }[]> {
  const bought = new Map(p.assets.map(a => [a.id, a.acquiredOn])), txs = p.transactions.filter(x => !x.deletedAt).map(x => { const on = x.type === 'open' ? bought.get(x.assetId!) : null; return on && on < x.date ? { ...x, date: on } : x; });
  const out = new Map<string, { date: string; amount: D }[]>(), was = new Map<string, D>(), unknown = new Set(txs.filter(x => x.type === 'open' && x.cost === null).map(x => x.assetId));
  const counted = p.assets.filter(a => !isPound(a) && !unknown.has(a.id));
  for (const date of [...new Set(txs.map(x => x.date))].sort()) {
    const { positions } = replay({ ...p, transactions: txs }, date);
    for (const a of counted) {
      const pos = positions.get(a.id)!; if (!pos.count || pos.cost === null) continue;
      const paid = pos.cost.minus(pos.realised).minus(pos.income).plus(pos.fees), amount = paid.minus(was.get(a.id) ?? 0);
      if (!amount.isZero()) { (out.get(a.id) ?? out.set(a.id, []).get(a.id)!).push({ date, amount }); was.set(a.id, paid); }
    }
  }
  return out;
}
