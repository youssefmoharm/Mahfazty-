// Paying for something big at once, or in installments. Only arithmetic on what the person was offered: no prices or rates of our own.
import { D } from './ledger';
import type { Pair } from './i18n';

export const EVERY_MONTHS: [number, Pair][] = [[1, ['كل شهر', 'Every month']], [3, ['كل 3 شهور', 'Every 3 months']], [6, ['كل 6 شهور', 'Every 6 months']], [12, ['كل سنة', 'Every year']]];
export interface Offer { /** The price when it is all paid today. */ cash: D; down: D; installment: D; count: number; every: number; /** Paid once with the down payment. */ fees: D; /** Percent a year the money would earn if it stayed with the person. */ earns: D }
export interface Compared {
  /** Everything the installments come to, and how much of it is above the cash price. */
  total: D; extra: D;
  /** The yearly rate the installments really cost; null when there is none to work out. */
  rate: number | null;
  /** What has to be put aside today, at the return the money earns, to pay the installments when they fall due. */
  today: D; saves: 'cash' | 'installments' | 'same'; by: D;
  months: number; monthly: D;
}
/** What payments are worth today at a monthly rate. */
const worth = (o: Offer, i: number) => { let s = 0; for (let k = 1; k <= o.count; k++) s += o.installment.toNumber() / (1 + i) ** (k * o.every); return s; };
export function compare(o: Offer): Compared | null {
  if (!o.cash.gt(0) || !o.installment.gt(0) || o.count < 1 || o.count > 480) return null;
  const upfront = o.down.plus(o.fees), total = upfront.plus(o.installment.times(o.count)), extra = total.minus(o.cash), borrowed = o.cash.minus(upfront).toNumber();
  let rate: number | null = null;
  if (borrowed > 0 && extra.gt(0)) {
    let lo = 0, hi = 1; for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (worth(o, mid) > borrowed) lo = mid; else hi = mid; }
    // Above 100% a month the offer is something else, and a rate would only mislead.
    rate = lo > 0.99 ? null : ((1 + lo) ** 12 - 1) * 100;
  }
  const now = upfront.plus(new D(worth(o, (1 + o.earns.toNumber() / 100) ** (1 / 12) - 1).toFixed(2))), by = now.minus(o.cash), near = by.abs().lt(o.cash.times('0.005'));
  return { total, extra, rate, today: now, saves: near ? 'same' : by.gt(0) ? 'cash' : 'installments', by: by.abs(), months: o.count * o.every, monthly: o.installment.div(o.every) };
}
