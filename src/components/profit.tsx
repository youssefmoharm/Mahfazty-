import type { DayPoint } from '@/lib/history';
import type { DayPrices, Market } from '@/lib/types';
import type { Book } from '@/server/book';
import { D } from '@/lib/ledger';
import type { Pair } from '@/lib/i18n';
import { Chart, type Point } from './chart';

type Days = Map<string, DayPrices['prices']>;
/** Amounts on past days are shown in the base currency at that day's own rate, and left out when there is none. */
export function points(book: Book, days: Days, list: DayPoint[], pick: (p: DayPoint) => D, also?: (p: DayPoint) => D, plus = false): Point[] {
  const { view, f, today, market } = book, out: Point[] = []; let skipped = false;
  const label = (v: D) => view.hide ? '••••' : `${v.lt(0) ? '−' : plus && v.gt(0) ? '+' : ''}${v.abs().toNumber().toLocaleString('en-US', { maximumFractionDigits: 0 })} ${f.unit}`;
  for (const p of list) {
    const rate = view.base === 'EGP' ? '1' : p.date === today ? (market as Market)[view.base]?.price : days.get(p.date)?.[view.base];
    if (!rate) { skipped = true; continue; }
    const v = pick(p).div(rate), w = also?.(p).div(rate);
    out.push({ date: p.date, value: view.hide ? 0 : v.toNumber(), label: label(v), gap: out.length > 0 && (p.gap || skipped), ...(w ? { also: view.hide ? 0 : w.toNumber(), alsoLabel: label(w) } : {}) }); skipped = false;
  }
  return out;
}
const GAP: Pair = ['المتقطع: أيام مفيش ليها سعر معروف.', 'Dashed: days without a known price.'];
export function ProfitChart({ book, days, list, title }: { book: Book; days: Days; list: DayPoint[]; title: Pair }) {
  const s = points(book, days, list, p => p.profit, undefined, true), { t } = book.f;
  if (s.length < 2) return <p className="s">{t(['الرسم هيبدأ يظهر بعد أول يومين ليهم سعر.', 'The chart appears once there are two days with a price.'])}</p>;
  return <Chart points={s} today={book.today} lang={book.view.lang} hide={book.view.hide} signed title={title} gapNote={GAP} />;
}
export function WorthChart({ book, days, list }: { book: Book; days: Days; list: DayPoint[] }) {
  const s = points(book, days, list, p => p.value, p => p.paid);
  return s.length < 2 ? null : <Chart points={s} today={book.today} lang={book.view.lang} hide={book.view.hide} title={['قيمة أصولك', 'What your assets are worth']} gapNote={GAP} names={[['قيمتها', 'Worth'], ['فلوسك اللي فيها', 'Your money in them']]} />;
}
