import 'server-only';
import type { Errors, Values } from '@/lib/entry';
import { readNumber } from '@/lib/format';
import { today, tr, type Lang } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { refuse } from './change';

export const reload = (lang: Lang) => refuse(lang, 'افتح الصفحة من جديد وجرّب تاني.', 'Reload the page and try again.');
export const isDay = (d: string | undefined): d is string => !!d && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d) && d >= '1950-01-01';

/** Reads one form, and collects what has to be fixed. */
export function reader(v: Values, lang: Lang) {
  const errors: Errors = {}, t = tr(lang);
  return {
    errors, t,
    number(k: string, max: number, places = 2, zero = false) {
      if (zero && !v[k]?.trim()) return '0';
      const x = readNumber(v[k]), n = x ? new D(x).toDecimalPlaces(places) : null;
      if (zero && n?.isZero()) return '0';
      if (!n?.gt(0) || n.gt(max)) { errors[k] = t(n?.gt(max) ? ['الرقم كبير زيادة عن اللازم.', 'That number is too large.'] : ['اكتب رقم أكبر من صفر.', 'Enter a number above zero.']); return null; }
      return n.toFixed();
    },
    whole(k: string, min: number, max: number) {
      const x = readNumber(v[k] || '0'), n = Number(x ?? NaN);
      if (Number.isInteger(n) && n >= min && n <= max) return n;
      errors[k] = t([`اكتب رقم من ${min} لـ ${max}.`, `Enter a number from ${min} to ${max}.`]); return min;
    },
    day(k: string, past = true) {
      const d = v[k];
      if (!isDay(d)) { errors[k] = t(['اختار تاريخ.', 'Choose a date.']); return today(); }
      if (past && d > today()) errors[k] = t(['التاريخ لسه ماجاش.', 'That date is in the future.']);
      return d;
    },
    name(k = 'name') { const n = (v[k] ?? '').trim().slice(0, 60); if (!n) errors[k] = t(['اكتب اسم.', 'Enter a name.']); return n; },
  };
}
