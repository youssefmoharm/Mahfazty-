// An estimate of zakat from the person's records. Every rule scholars differ on is a choice, and the defaults follow
// Dar al-Ifta al-Misriyyah's published fatwas (see SOURCES). No database or screen code here.
import { D, type Totals, type Valued } from './ledger';
import { shiftDay, type Pair } from './i18n';
import type { Asset, Market, Portfolio } from './types';

export interface ZakatRules {
  nisab: 'gold21' | 'gold24' | 'silver';
  year: 'lunar' | 'solar';
  /** Count jewellery kept for personal use. */
  jewellery: boolean;
  /** Certificates: 2.5% of the money itself, or a tenth of what it paid. */
  savings: 'principal' | 'income';
  /** Take debts off first. */
  debts: boolean;
  /** Each asset waits for its own year, or everything falls due together on one day. */
  dates: 'each' | 'together';
  /** Since when the person has had at least the nisab. */
  since: string | null;
  picks: Record<string, boolean>;
}
export const DEFAULTS: ZakatRules = { nisab: 'gold21', year: 'lunar', jewellery: false, savings: 'principal', debts: true, dates: 'each', since: null, picks: {} };
export const SOURCES: [Pair, string][] = [
  [['النصاب والنسبة: فتوى دار الإفتاء رقم 7506', 'Threshold and rate: Dar al-Ifta fatwa 7506'], 'https://www.dar-alifta.org/ar/fatwa/details/18349/'],
  [['الحلي للاستعمال الشخصي', 'Jewellery for personal use'], 'https://dar-alifta.org/en/fatwa/details/7733/paying-zakat-on-jewelry'],
  [['الودائع والشهادات', 'Deposits and certificates'], 'https://www.dar-alifta.org/ar/fatwa/details/12354/'],
  [['الأسهم', 'Shares'], 'https://dar-alifta.org/en/fatwa/details/7725/how-can-i-calculate-the-zakat-on-money-invested-in-the-stock-market'],
  [['الفلوس اللي سلّفتها لحد: فتوى رقم 4399', 'Money you lent: fatwa 4399'], 'https://www.dar-alifta.org/ar/fatwa/details/14460'],
];
/** A lunar year is about 354 days. Paying by the solar year covers its eleven extra days with a slightly higher rate. */
const YEAR = { lunar: 354, solar: 365 }, RATE = { lunar: '2.5', solar: '2.577' };
export const rateOfYear = (r: ZakatRules) => RATE[r.year];
/** Property and other belongings are only counted when they are held to be sold, and money lent only once it is back. */
export const byDefault = (a: Pick<Asset, 'category' | 'form'>, r: ZakatRules) => a.category === 'real_estate' || a.category === 'other' || a.category === 'lent' ? false : (a.category === 'gold' || a.category === 'silver') && a.form === 'jewellery' ? r.jewellery : true;

export interface ZakatLine {
  h: Valued; counted: boolean;
  /** When a full year will have passed over it; null when it is not counted. */
  on: string | null; ready: boolean;
  /** Taken as a tenth of what it paid over the past year. */
  tenth: D | null;
}
export interface Zakat {
  /** Pounds, or null while the price of the metal it rests on is missing. */
  nisab: D | null;
  lines: ZakatLine[];
  wealth: D; debts: D; net: D; ready: D; reached: boolean; base: D; due: D;
  /** The next day more falls due, for what is not ready yet. */
  next: string | null;
  /** Assets that should count and have no price. */
  missing: string[];
}
export function zakat(p: Portfolio, totals: Totals, market: Market, r: ZakatRules, today: string): Zakat {
  const metal = r.nisab === 'silver' ? market.silver : market.gold, days = YEAR[r.year], zero = new D(0);
  const nisab = metal ? new D(metal.price).times(r.nisab === 'silver' ? 595 : r.nisab === 'gold21' ? new D(85).times(875).div(1000) : 85).toDecimalPlaces(2) : null;
  const live = p.transactions.filter(x => !x.deletedAt), first = (id: string) => live.filter(x => [x.assetId, x.accountId, x.toAssetId].includes(id)).reduce((m, x) => (x.date < m ? x.date : m), today);
  const held = totals.holdings.filter(h => h.position.quantity.gt(0)), counts = (a: Asset) => r.picks[a.id] ?? byDefault(a, r);
  const lines = held.filter(h => h.value).map((h): ZakatLine => {
    const a = h.asset, counted = counts(a);
    if (!counted) return { h, counted, on: null, ready: false, tenth: null };
    const from = r.dates === 'together' || a.category === 'cash' || a.form === 'circle' ? r.since ?? first(a.id) : a.acquiredOn ?? r.since ?? first(a.id), on = shiftDay(from, days), ready = on <= today;
    const income = live.filter(x => x.type === 'interest' && x.assetId === a.id && x.date > shiftDay(today, -days)).reduce((s, x) => s.plus(new D(x.amount!).times(x.rate)), zero);
    return { h, counted, on, ready, tenth: r.savings === 'income' && a.form === 'certificate' ? income.div(10).toDecimalPlaces(2) : null };
  });
  const sum = (list: ZakatLine[]) => list.reduce((s, l) => s.plus(l.h.value!), zero), counted = lines.filter(l => l.counted), wealth = sum(counted), debts = r.debts ? totals.totalLiabilities : zero, net = D.max(0, wealth.minus(debts));
  const reached = !!nisab && net.gte(nisab), ready = counted.filter(l => l.ready), base = D.max(0, sum(ready.filter(l => !l.tenth)).minus(debts));
  const due = reached ? base.times(RATE[r.year]).div(100).plus(ready.reduce((s, l) => s.plus(l.tenth ?? 0), zero)).toDecimalPlaces(2) : zero;
  return { nisab, lines, wealth, debts, net, ready: sum(ready), reached, base, due, next: counted.filter(l => !l.ready).map(l => l.on!).sort()[0] ?? null, missing: held.filter(h => !h.value && counts(h.asset)).map(h => h.asset.name) };
}
