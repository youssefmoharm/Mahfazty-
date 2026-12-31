// How the price paid for gold or silver splits into metal and making charge.
import type { Tx } from '../types';
import { D, money } from './money';

export interface Purchase {
  paid: D;
  /** What the metal alone was worth on the day. */
  metal: D | null;
  making: D | null;
  /** The making charge was worked out and not entered. */
  worked: boolean;
  /** The price paid was below the metal's value that day, so one of the answers or the day's price is off. */
  short: boolean;
}
/** Splits what was paid for gold or silver into the metal and the making charge. What the person entered wins over a looked-up price. */
export function purchase(x: Pick<Tx, 'cost' | 'quantity' | 'gift' | 'making' | 'dayPrice'>): Purchase | null {
  if (!x.cost || !x.quantity) return null;
  const paid = new D(x.cost), none = { paid, making: null, worked: false, short: false };
  if (x.making !== null) return { ...none, metal: paid.minus(x.making), making: new D(x.making) };
  const metal = x.dayPrice ? money(new D(x.quantity).times(x.dayPrice)) : null;
  if (!metal || x.gift) return { ...none, metal };
  return metal.gt(paid) ? { ...none, metal, short: true } : { paid, metal, making: paid.minus(metal), worked: true, short: false };
}

/** The price per gram on the day that the split rests on. A making charge the person entered outranks a looked-up price, so the price then follows from it. */
export function gramThen(x: Pick<Tx, 'cost' | 'quantity' | 'gift' | 'making' | 'dayPrice' | 'daySource'>): { price: D; looked: boolean } | null {
  if (x.dayPrice && !x.daySource) return { price: new D(x.dayPrice), looked: false };
  const p = x.making !== null ? purchase(x) : null;
  if (p) return { price: p.metal!.div(x.quantity!).toDecimalPlaces(2), looked: false };
  return x.dayPrice ? { price: new D(x.dayPrice), looked: true } : null;
}
