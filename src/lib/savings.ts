// Bank certificates and savings circles (gam'eya): when money is due and how much. The money itself lives in the
// transactions, so what is paid, received or owed is always worked out from them. No database or screen code here.
import { D } from './ledger';
import type { Alert } from './alerts';
import type { Pair } from './i18n';
import type { Asset, Portfolio, Tx } from './types';

export const PAYS = ['month', 'quarter', 'half', 'year', 'end'] as const;
export type Pays = (typeof PAYS)[number];
export const PAYS_NAME: Record<Pays, Pair> = { month: ['كل شهر', 'Monthly'], quarter: ['كل 3 شهور', 'Every 3 months'], half: ['كل 6 شهور', 'Every 6 months'], year: ['كل سنة', 'Yearly'], end: ['في الآخر مرة واحدة', 'Once, at the end'] };
const MONTHS: Record<Exclude<Pays, 'end'>, number> = { month: 1, quarter: 3, half: 6, year: 12 };
export interface Certificate {
  assetId: string;
  /** Percent a year, one for each year. The last one goes on for later years. */
  rates: string[];
  pays: Pays; startsOn: string; endsOn: string;
}

export const EVERY = ['month', 'half', 'week'] as const;
export type Every = (typeof EVERY)[number];
export const EVERY_NAME: Record<Every, Pair> = { month: ['كل شهر', 'Every month'], half: ['كل 15 يوم', 'Twice a month'], week: ['كل أسبوع', 'Every week'] };
export interface Circle {
  assetId: string; liabilityId: string; installment: string; every: Every; members: number;
  /** Which payment day the person receives the whole sum on, counted from 1. */
  turn: number;
  startsOn: string; paidBefore: number; receivedBefore: boolean;
}
export interface Plans { certificates: Certificate[]; circles: Circle[] }

/** The same day some months later, or the last day of a shorter month. */
export function addMonths(d: string, n: number): string {
  const [y, m, day] = d.split('-').map(Number) as [number, number, number], last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(day, last))).toISOString().slice(0, 10);
}
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

export interface Due { date: string; amount: D }
/** Every interest payment of a certificate. Banks differ by a few pounds in how they count days, so these are close estimates. */
export function payouts(c: Certificate, principal: D): Due[] {
  const rate = (month: number) => new D(c.rates[Math.min(Math.floor(month / 12), c.rates.length - 1)]!), part = (month: number, months: number) => principal.times(rate(month)).div(100).times(months).div(12);
  const out: Due[] = [], step = c.pays === 'end' ? 1 : MONTHS[c.pays];
  let total = new D(0);
  for (let m = 0; m < 1200; m += step) {
    const date = addMonths(c.startsOn, m + step);
    if (date > c.endsOn) break;
    let amount = new D(0); for (let k = m; k < m + step; k++) amount = amount.plus(part(k, 1));
    if (c.pays === 'end') total = total.plus(amount); else out.push({ date, amount: amount.toDecimalPlaces(2) });
  }
  return c.pays === 'end' ? [{ date: c.endsOn, amount: total.toDecimalPlaces(2) }] : out;
}

export interface CertificateState {
  principal: D; due: Due[];
  /** Payments whose day has come since the certificate was added here and that nobody recorded yet. */
  waiting: Due[];
  next: Due | null; ended: boolean; cashed: boolean;
}
const live = (p: Portfolio) => p.transactions.filter(x => !x.deletedAt);
export function certificateState(c: Certificate, p: Portfolio, today: string): CertificateState {
  const own = live(p).filter(x => x.assetId === c.assetId), start = own.find(x => x.type === 'open' || x.type === 'buy');
  const principal = own.reduce((s, x) => (x.type === 'open' || x.type === 'buy' ? s.plus(x.quantity!) : x.type === 'sell' ? s.minus(x.quantity!) : s), new D(0)), bought = own.reduce((s, x) => (x.type === 'open' || x.type === 'buy' ? s.plus(x.quantity!) : s), new D(0));
  const cashed = bought.gt(0) && !principal.gt(0), due = payouts(c, principal.gt(0) ? principal : bought);
  const since = start?.createdAt.slice(0, 10) ?? today, paid = own.filter(x => x.type === 'interest').map(x => x.date);
  const waiting = cashed ? [] : due.filter((d, i) => d.date > since && d.date <= today && !paid.some(x => x >= d.date && x < (due[i + 1]?.date ?? '9999')));
  return { principal, due, waiting, next: cashed ? null : due.find(d => d.date > today) ?? null, ended: c.endsOn <= today, cashed };
}

/** The day of payment `n`, counted from 1. */
export function payDay(c: Pick<Circle, 'startsOn' | 'every'>, n: number): string {
  const i = n - 1;
  return c.every === 'week' ? addDays(c.startsOn, i * 7) : c.every === 'month' ? addMonths(c.startsOn, i) : i % 2 ? addDays(addMonths(c.startsOn, (i - 1) / 2), 15) : addMonths(c.startsOn, i / 2);
}
export interface CircleState {
  /** The whole sum handed over on the person's turn. */
  sum: D; paid: number; received: boolean; receivesOn: string;
  next: string | null; late: number; done: boolean;
  /** Net position: what the circle owes the person, or below zero what they still owe it. */
  balance: D;
}
export function circleState(c: Circle, p: Portfolio, today: string): CircleState {
  const txs = live(p), each = new D(c.installment), put = txs.filter(x => (x.type === 'buy' && x.assetId === c.assetId) || (x.type === 'repay' && x.liabilityId === c.liabilityId)).reduce((s, x) => s.plus(x.amount!), new D(0));
  const paid = Math.min(c.members, c.paidBefore + put.div(each).floor().toNumber());
  const received = c.receivedBefore || txs.some(x => (x.type === 'sell' && x.assetId === c.assetId) || (x.type === 'borrow' && x.liabilityId === c.liabilityId));
  let late = 0; while (paid + late < c.members && payDay(c, paid + late + 1) <= today) late++;
  const sum = each.times(c.members);
  return { sum, paid, received, receivesOn: payDay(c, c.turn), next: paid < c.members ? payDay(c, paid + 1) : null, late, done: paid >= c.members && received, balance: each.times(paid).minus(received ? sum : 0) };
}

const blank = (id: string, type: Tx['type'], date: string, seq: number): Tx => ({
  id, seq, type, date, assetId: null, toAssetId: null, accountId: null, liabilityId: null, quantity: null, amount: null, currency: 'EGP', rate: '1', price: null, cost: null, gift: false,
  making: null, dayPrice: null, daySource: null, fee: null, memo: null, createdAt: new Date().toISOString(), deletedAt: null, edits: 0,
});
const nextSeq = (p: Portfolio) => p.transactions.reduce((m, x) => Math.max(m, x.seq), 0) + 1;
/** Paying: money the circle holds for the person until their turn, and paying off what they owe after it. */
export function payCircle(c: Circle, p: Portfolio, id: string, date: string, accountId: string | null): Tx {
  const x = { ...blank(id, circleState(c, p, date).received ? 'repay' : 'buy', date, nextSeq(p)), amount: new D(c.installment).toFixed(), accountId };
  return x.type === 'repay' ? { ...x, liabilityId: c.liabilityId } : { ...x, assetId: c.assetId, quantity: x.amount };
}
/** Receiving: the person's own payments come back, and the rest is owed until the last payment. */
export function receiveCircle(c: Circle, p: Portfolio, ids: [string, string], date: string, accountId: string | null): Tx[] {
  const { paid, sum } = circleState(c, p, date), back = new D(c.installment).times(paid), rest = sum.minus(back), seq = nextSeq(p);
  return [
    ...(back.gt(0) ? [{ ...blank(ids[0], 'sell', date, seq), assetId: c.assetId, quantity: back.toFixed(), amount: back.toFixed(), accountId }] : []),
    ...(rest.gt(0) ? [{ ...blank(ids[1], 'borrow', date, seq + 1), liabilityId: c.liabilityId, amount: rest.toFixed(), accountId }] : []),
  ];
}
/** What someone already had in a circle, or owed it, when they added it here. */
export function openCircle(c: Circle, id: string, today: string, seq: number): Tx | null {
  const each = new D(c.installment), left = each.times(c.members - c.paidBefore), put = each.times(c.paidBefore);
  if (c.receivedBefore) return left.gt(0) ? { ...blank(id, 'borrow', today, seq), liabilityId: c.liabilityId, amount: left.toFixed() } : null;
  return put.gt(0) ? { ...blank(id, 'open', today, seq), assetId: c.assetId, quantity: put.toFixed(), price: '1', cost: put.toFixed() } : null;
}

export const isCircle = (a: Pick<Asset, 'form'>) => a.form === 'circle';
const DAY = 864e5, ahead = (d: string, today: string) => Math.round((Date.parse(d) - Date.parse(today)) / DAY);
export const recordInterest = (id: string, d: Due) => `/transactions/new?${new URLSearchParams({ type: 'interest', asset: id, amount: d.amount.toFixed(), date: d.date })}`;
export const cashIn = (id: string, principal: D, date: string) => `/transactions/new?${new URLSearchParams({ type: 'sell', asset: id, quantity: principal.toFixed(), amount: principal.toFixed(), date })}`;

/** Payments and dates that need the person: due, late or close. */
export function planAlerts(plans: Plans, p: Portfolio, today: string): Alert[] {
  const out: Alert[] = [], name = (id: string) => p.assets.find(a => a.id === id)?.name ?? '';
  for (const c of plans.certificates) {
    const s = certificateState(c, p, today), n = name(c.assetId), left = ahead(c.endsOn, today), href = `/assets/${c.assetId}`;
    if (s.cashed) continue;
    if (s.waiting.length) out.push({ key: `interest-${c.assetId}`, tone: 'information', title: [`عائد «${n}» نزل؟`, `Did the interest on “${n}” arrive?`], text: s.waiting.length === 1 ? ['ميعاده جه ولسه ما اتسجلش.', 'It was due and is not recorded yet.'] : [`${s.waiting.length} دفعات ميعادها جه ولسه ما اتسجلتش.`, `${s.waiting.length} payments were due and are not recorded yet.`], href, action: ['سجّله', 'Record it'] });
    if (s.ended) out.push({ key: `ended-${c.assetId}`, tone: 'warning', title: [`شهادة «${n}» خلصت`, `“${n}” has matured`], text: ['سجّل فلوسها راحت فين عشان حساباتك تفضل مظبوطة.', 'Record where the money went to keep your balances right.'], href, action: ['افتح الشهادة', 'Open it'] });
    else if (left <= 30) out.push({ key: `ends-${c.assetId}`, tone: 'information', title: [`شهادة «${n}» هتخلص قريب`, `“${n}” matures soon`], text: [`فاضل ${left} يوم.`, `${left} days left.`], href, action: ['شوف التفاصيل', 'See details'] });
  }
  for (const c of plans.circles) {
    const s = circleState(c, p, today), n = name(c.assetId), href = `/assets/${c.assetId}`, soon = s.next ? ahead(s.next, today) : 99;
    if (s.done) continue;
    if (!s.received && s.receivesOn <= today) out.push({ key: `turn-${c.assetId}`, tone: 'information', title: [`دورك في «${n}» جه`, `It is your turn in “${n}”`], text: ['لما تقبض، سجّلها عشان الفلوس تنزل في حسابك.', 'Once you receive the money, record it so it lands in your account.'], href, action: ['سجّل القبض', 'Record it'] });
    if (s.late) out.push({ key: `late-${c.assetId}`, tone: 'warning', title: [`قسط «${n}» ميعاده جه`, `A payment to “${n}” is due`], text: s.late === 1 ? ['لسه ما اتسجلش إنك دفعته.', 'It is not recorded as paid yet.'] : [`${s.late} أقساط لسه ما اتسجلوش.`, `${s.late} payments are not recorded yet.`], href, action: ['سجّل القسط', 'Record it'] });
    else if (soon <= 3) out.push({ key: `soon-${c.assetId}`, tone: 'information', title: [`قسط «${n}» قرّب`, `A payment to “${n}” is coming up`], text: soon === 1 ? ['ميعاده بكرة.', 'It is due tomorrow.'] : [`فاضل عليه ${soon} يوم.`, `Due in ${soon} days.`], href, action: ['شوف الجمعية', 'See the circle'] });
  }
  return out;
}
