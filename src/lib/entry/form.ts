// What a form sends and what reading it gives back.
import { D, type Totals } from '../ledger';
import { tr, type Lang, type Pair } from '../i18n';
import { readNumber } from '../format';
import { CURRENCIES, type Asset, type Currency, type DayPrices, type Liability, type Market, type Portfolio, type Tx } from '../types';

export type Values = Record<string, string>;
export type Errors = Record<string, string>;
export interface Context { portfolio: Portfolio; market: Market; today: string; lang: Lang; /** Prices on the purchase date, when they are known. */ day?: DayPrices | null }
export interface Prepared {
  errors: Errors;
  tx?: Tx;
  asset?: Asset;
  liability?: Liability;
  /** The records as they would be after saving, and what they add up to. */
  next?: Portfolio;
  after?: Totals;
  /** An identical transaction already exists on that day. */
  twin?: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isId = (x: unknown): x is string => typeof x === 'string' && UUID.test(x);

const NEED: Pair = ['اكتب رقم أكبر من صفر.', 'Enter a number above zero.'], BAD: Pair = ['الرقم مش واضح. اكتبه بالأرقام بس.', 'That isn’t a number. Use digits only.'];
const BIG: Pair = ['الرقم كبير زيادة عن اللازم.', 'That number is too large.'];
export const NAME: Pair = ['اكتب اسم.', 'Enter a name.'];

export function reader(v: Values, c: Context) {
  const errors: Errors = {}, t = tr(c.lang);
  return {
    errors, t,
    number(k: string, places: number, required = true, max = '999999999999', zero = false): string | null {
      const x = readNumber(v[k]);
      if (x === undefined) { errors[k] = t(BAD); return null; }
      const n = x === null ? null : new D(x).toDecimalPlaces(places);
      if (n?.gt(max)) { errors[k] = t(BIG); return null; }
      if (n?.isZero() && zero) return '0';
      if (!n || !n.gt(0)) { if (required) errors[k] = t(NEED); return null; }
      return n.toFixed();
    },
    text: (k: string, max = 60) => (v[k] ?? '').trim().slice(0, max) || null,
    day(k: string, required = true): string | null {
      const d = v[k] ?? '';
      if (!d && !required) return null;
      const real = /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
      if (!real || d < '1950-01-01') { errors[k] = t(['اختار تاريخ.', 'Choose a date.']); return null; }
      if (d > c.today) { errors[k] = t(['التاريخ لسه ماجاش.', 'That date is in the future.']); return null; }
      return d;
    },
    currency: (k: string): Currency => CURRENCIES.find(x => x === v[k]) ?? 'EGP',
  };
}
export type Reader = ReturnType<typeof reader>;
