// Turning exact amounts into text. Works on the server and in the browser.
import { D } from './ledger';
import { CURRENCY, tr, unitName, type Lang } from './i18n';
import type { Asset, Currency } from './types';

/** How this person wants amounts shown. `rate` is pounds per unit of the base currency. */
export interface View { lang: Lang; base: Currency; rate: string; hide: boolean }
export const MASK = '••••';

const group = (s: string) => s.replace(/^\d+/, i => i.replace(/\B(?=(\d{3})+$)/g, ','));
/** Digits with separators and no sign. */
export const digits = (x: D | string | number, places: number, trim = false) => {
  const s = new D(x).abs().toFixed(places);
  return group(trim && places ? s.replace(/\.?0+$/, '') : s);
};
const sign = (x: D, plus = false) => (x.lt(0) ? '−' : plus ? '+' : '');

export function formatter(v: View) {
  const t = tr(v.lang), P = (x: D | string) => new D(x).div(v.rate);
  return {
    t, view: v,
    unit: t(v.base === 'EGP' ? ['ج.م', 'EGP'] : CURRENCY[v.base]),
    /** Pounds, shown whole in the base currency. */
    whole: (x: D | string) => (v.hide ? MASK : sign(new D(x)) + digits(P(x), 0)),
    signed: (x: D | string) => (v.hide ? MASK : sign(new D(x), true) + digits(P(x), 0)),
    /** An amount in the currency it was recorded in, with piastres only when there are any. */
    own: (x: D | string) => (v.hide ? MASK : sign(new D(x)) + (new D(x).isInteger() ? digits(x, 0) : digits(x, 2))),
    price: (x: D | string) => digits(x, 4, true),
    percent: (x: D | string, places = 1) => digits(x, places) + '%',
    quantity: (a: Asset, q: D | string) => a.unit === 'own' ? `${digits(new D(q).times(100), 2, true)}%` : v.hide ? MASK : digits(q, 6, true),
    unitName: (a: Asset) => t(unitName(a)),
  };
}
export type Fmt = ReturnType<typeof formatter>;

/** Reads what a person types: Arabic or Latin digits, with or without separators. Null when empty, NaN text when it is not a number. */
export function readNumber(s: string | undefined | null): string | null | undefined {
  const x = (s ?? '').trim().replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776)).replace(/[,٬\s]/g, '').replace('٫', '.');
  if (x === '') return null;
  return /^\d{1,15}(\.\d*)?$|^\.\d+$/.test(x) ? new D(x.replace(/\.$/, '')).toFixed() : undefined;
}
