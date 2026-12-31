// Exact decimal arithmetic, and how far amounts and quantities are rounded.
import Decimal from 'decimal.js';
import type { Asset, Currency, Market } from '../types';

export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type D = Decimal;
export const ZERO = new D(0);
export const dec = (x: string | null | undefined) => (x === null || x === undefined ? ZERO : new D(x));
export const money = (x: D) => x.toDecimalPlaces(2);
export const units = (x: D) => x.toDecimalPlaces(6);

export const isPound = (a: Asset) => a.category === 'cash' && a.currency === 'EGP';

/** Pounds for one unit of a currency, or null when no rate is stored. */
export function rateOf(currency: Currency, market: Market): D | null {
  if (currency === 'EGP') return new D(1);
  const p = market[currency];
  return p ? new D(p.price) : null;
}
