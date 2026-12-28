import type { DayPoint } from '@/lib/history';
import type { DayPrices, Market } from '@/lib/types';
import type { Book } from '@/server/book';
import { D, isPound } from '@/lib/ledger';
import type { Pair } from '@/lib/i18n';
import { Chart, type Mark, type Point } from './chart';
import { txAmount, txTitle } from './ui';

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
/** The days something was bought or sold, for one asset or all of them. Money moved in and out of accounts is not a purchase. */
export function marksOf({ portfolio: p, f }: Book, assetId?: string): Mark[] {
  return p.transactions.flatMap(x => {
    const a = p.assets.find(y => y.id === x.assetId);
    if (x.deletedAt || !a || isPound(a) || a.category === 'lent' || (assetId && a.id !== assetId) || !['open', 'buy', 'sell'].includes(x.type)) return [];
    return [{ date: (x.type === 'open' && a.acquiredOn) || x.date, sold: x.type === 'sell', text: `${txTitle(x, p, f)}${f.t(['، ', ', '])}${txAmount(x, p, f)}` }];
  });
}
const GAP: Pair = ['المتقطع: أيام مفيش ليها سعر معروف.', 'Dashed: days without a known price.'];
export function ProfitChart({ book, days, list, title, asset }: { book: Book; days: Days; list: DayPoint[]; title: Pair; asset?: string }) {
  const s = points(book, days, list, p => p.profit, undefined, true), { t } = book.f;
  if (s.length < 2) return <p className="s">{t(['الرسم هيبدأ يظهر بعد أول يومين ليهم سعر.', 'The chart appears once there are two days with a price.'])}</p>;
  return <Chart points={s} today={book.today} lang={book.view.lang} hide={book.view.hide} signed title={title} gapNote={GAP} marks={marksOf(book, asset)} />;
}
export function WorthChart({ book, days, list }: { book: Book; days: Days; list: DayPoint[] }) {
  const s = points(book, days, list, p => p.value, p => p.paid);
  return s.length < 2 ? null : <Chart points={s} today={book.today} lang={book.view.lang} hide={book.view.hide} title={['قيمة أصولك', 'What your assets are worth']} gapNote={GAP} marks={marksOf(book)} names={[['قيمتها', 'Worth'], ['فلوسك اللي فيها', 'Your money in them']]} />;
}
