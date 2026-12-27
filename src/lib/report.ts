// What one month did to someone's wealth. Both ends of the month are worked out from today's records with the prices
// stored on those days, so a corrected transaction also corrects the report. No database or drawing code here.
import type { Alert } from './alerts';
import { monthText, shiftDay } from './i18n';
import { D, calculate, snapshotNear, type Totals } from './ledger';
import type { Asset, Currency, Market, Portfolio, Snapshot, Tx } from './types';

const lastDay = (month: string) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y!, m!, 0)).toISOString().slice(0, 10); };
/** Months with at least one stored day, newest first. */
export const monthsOf = (days: Snapshot[], today: string) => [...new Set([...days.map(s => s.date), today].map(d => d.slice(0, 7)))].sort().reverse();
export const asMarket = (prices: Snapshot['prices'], day: string): Market => Object.fromEntries(Object.entries(prices).map(([k, price]) => [k, { price, source: '', observedAt: day }]));

export interface Side { date: string; totals: Totals; prices: Snapshot['prices'] }
export interface ReportLine { asset: Asset; start: D | null; end: D | null }
export interface MonthReport {
  month: string; ongoing: boolean;
  /** Null when no day at the start of the month was stored. */
  start: Side | null; end: Side;
  change: D | null; added: D | null; rest: D | null;
  lines: ReportLine[]; debts: { name: string; end: D | null; start: D | null }[];
  transactions: Tx[]; days: { date: string; netWorth: D }[];
}
/** Null when nothing was stored close enough to the end of the month. */
export function monthReport(p: Portfolio, days: Snapshot[], market: Market, month: string, today: string): MonthReport | null {
  const ongoing = month === today.slice(0, 7), last = lastDay(month), side = (date: string, prices: Snapshot['prices'], m = asMarket(prices, date)): Side => ({ date, prices, totals: calculate(p, m, date) });
  const closing = ongoing ? null : snapshotNear(days, last, 4);
  if (!ongoing && (!closing || closing.date.slice(0, 7) !== month)) return null;
  const end = closing ? side(closing.date, closing.prices) : side(today, Object.fromEntries(Object.entries(market).map(([k, m]) => [k, m.price])), market);
  const before = snapshotNear(days, shiftDay(`${month}-01`, -1), 4) ?? days.filter(s => s.date.startsWith(month) && s.date < end.date).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null, start = before ? side(before.date, before.prices) : null;
  // A side that left something out can't be compared with one that did not.
  const fair = start && !start.totals.missing.length && !end.totals.missing.length ? start : null, change = fair ? end.totals.netWorth.minus(fair.totals.netWorth) : null, added = fair ? end.totals.ledger.contributed.minus(fair.totals.ledger.contributed) : null;
  const at = (s: Side | null, id: string) => { const h = s?.totals.holdings.find(x => x.asset.id === id); return !s ? null : h ? h.value : new D(0); };
  const lines = p.assets.map(asset => ({ asset, start: at(start, asset.id), end: at(end, asset.id) })).filter(l => !(l.end?.isZero() && (!l.start || l.start.isZero()))).sort((a, b) => (b.end ?? new D(0)).cmp(a.end ?? 0));
  const owed = (s: Side | null, id: string, c: Currency) => { const b = s?.totals.ledger.debts.get(id)?.balance; if (!s || !b) return null; const r = c === 'EGP' ? '1' : s.prices[c]; return b.isZero() ? b : r ? b.times(r) : null; };
  return {
    month, ongoing, start, end, change, added, rest: change && added ? change.minus(added) : null, lines,
    debts: p.liabilities.map(l => ({ name: l.name, start: owed(start, l.id, l.currency), end: owed(end, l.id, l.currency) })).filter(d => !(d.end?.isZero() && (!d.start || d.start.isZero()))),
    transactions: p.transactions.filter(x => !x.deletedAt && x.date.startsWith(month) && x.date <= end.date).sort((a, b) => a.date.localeCompare(b.date) || a.seq - b.seq),
    days: [...days.filter(s => !s.missing.length && s.date >= (start?.date ?? `${month}-01`) && s.date < end.date).map(s => ({ date: s.date, netWorth: new D(s.netWorth) })), ...(end.totals.missing.length ? [] : [{ date: end.date, netWorth: end.totals.netWorth }])],
  };
}
/** For the first week of a month, says that last month's report is ready. */
export function reportAlert(days: Snapshot[], today: string): Alert[] {
  const month = shiftDay(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  if (Number(today.slice(8)) > 7 || !snapshotNear(days, lastDay(month), 4)) return [];
  return [{ key: `report-${month}`, tone: 'information', title: [`تقرير ${monthText(month, 'ar')} جاهز`, `Your ${monthText(month, 'en')} report is ready`], text: ['صافي ثروتك واللي اتغير في الشهر، في ملف PDF.', 'Your net worth and what changed during the month, as a PDF.'], href: '/report', action: ['نزّل التقرير', 'Get the report'] }];
}
