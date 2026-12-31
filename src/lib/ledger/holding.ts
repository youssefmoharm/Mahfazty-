// What is held of one asset or owed on one debt, and how units move in and out of it.
import { D, ZERO, money, units } from './money';

export interface Position {
  quantity: D;
  /** Pounds paid for what is still held; null when the person never entered it. */
  cost: D | null;
  realised: D;
  income: D;
  fees: D;
  /** Net money put into this asset, left out when working out a gain over a period. */
  put: D;
  /** The last price the person entered, in the asset's currency, and its date. */
  entered: { price: D; date: string } | null;
  count: number;
}
export interface Debt { balance: D; lastPaid: string | null; count: number }

export const emptyPosition = (pound: boolean): Position => ({ quantity: ZERO, cost: pound ? null : ZERO, realised: ZERO, income: ZERO, fees: ZERO, put: ZERO, entered: null, count: 0 });
export const emptyDebt = (): Debt => ({ balance: ZERO, lastPaid: null, count: 0 });

/** Takes units out at average cost, which leaves the average unchanged. */
export function takeOut(pos: Position, q: D, pound: boolean): D | null {
  const share = pos.cost === null || !pos.quantity.gt(0) ? null : q.eq(pos.quantity) ? pos.cost : money(pos.cost.times(q).div(pos.quantity));
  pos.quantity = units(pos.quantity.minus(q));
  if (pos.cost !== null && share) pos.cost = pos.cost.minus(share);
  // Nothing is left, so an unknown cost no longer matters.
  if (pos.quantity.isZero() && !pound) pos.cost = ZERO;
  return share;
}
export function putIn(pos: Position, q: D, cost: D | null) {
  pos.quantity = units(pos.quantity.plus(q));
  if (pos.cost !== null) pos.cost = cost === null ? null : pos.cost.plus(cost);
}
