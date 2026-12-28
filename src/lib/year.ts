// The story of a money year, in percentages and counts. No amount ever appears here, so a picture of it can be shared.
import { challengeState, type Challenge } from './challenges';
import type { Fmt } from './format';
import { CATEGORY, dateText, monthText, type Pair } from './i18n';
import { D, snapshotNear, type Totals } from './ledger';
import type { Portfolio, Snapshot } from './types';
import { weekBetween } from './week';

export interface Fact { key: string; /** The figure, short enough to be large. */ big: string; text: Pair; tone?: 'up' | 'down' }
export interface Story { year: number; /** The days compared; the first is later than January when the records are. */ from: string; to: string; whole: boolean; facts: Fact[] }
const pct = (x: D, f: Fmt, sign = false) => `${x.lt(0) ? '−' : sign ? '+' : ''}${f.percent(x, x.abs().lt(10) ? 1 : 0)}`;

/** The years there is something to tell about, newest first. */
export const yearsOf = (snapshots: Snapshot[], today: string) => [...new Set([today.slice(0, 4), ...snapshots.map(s => s.date.slice(0, 4))])].map(Number).sort((a, b) => b - a);
export function storyOf(year: number, x: { snapshots: Snapshot[]; portfolio: Portfolio; totals: Totals; goalsReached: number; challenges: Challenge[]; today: string }, f: Fmt): Story | null {
  const full = x.snapshots.filter(s => !s.missing.length), inYear = full.filter(s => s.date.startsWith(String(year))), start = snapshotNear(full, `${year - 1}-12-31`, 10) ?? inYear[0], end = inYear.at(-1);
  if (!start || !end || start.date >= end.date) return null;
  const facts: Fact[] = [], add = (key: string, big: string, ar: string, en: string, tone?: Fact['tone']) => facts.push({ key, big, text: [ar, en], ...(tone ? { tone } : {}) }), w = weekBetween(start, end), current = String(year) === x.today.slice(0, 4);
  if (w.percent && w.percent.abs().gte(0.05)) add('growth', pct(w.percent, f, true), w.percent.gt(0) ? 'زادت ثروتك' : 'اتغيرت ثروتك', w.percent.gt(0) ? 'growth in my net worth' : 'change in my net worth', w.percent.gt(0) ? 'up' : 'down');
  if (w.total.gt(0) && w.added.gt(0) && w.rest.gte(0)) { const mine = w.added.div(w.total).times(100); add('mine', pct(mine, f), 'من الزيادة دي حوّشتها بنفسك، والباقي من السوق والأرباح', 'of that growth I saved myself; the rest came from the market and income'); }
  const months = [...x.totals.ledger.contributedByMonth].filter(([m, v]) => m.startsWith(String(year)) && v.gt(0)).map(([m, v]) => ({ m, v })), best = [...months].sort((a, b) => b.v.cmp(a.v))[0];
  if (months.length) add('months', String(months.length), months.length === 1 ? 'شهر زوّدت فيه فلوس' : months.length === 2 ? 'عدد الشهور اللي زوّدت فيها فلوس' : months.length <= 10 ? 'شهور زوّدت فيها فلوس' : 'شهر زوّدت فيهم فلوس', months.length === 1 ? 'month I put money aside' : 'months I put money aside');
  if (best && months.length > 1) add('best', monthText(best.m, f.view.lang).split(' ')[0]!, 'أكتر شهر حوّشت فيه', 'my best month for saving');
  // Compared with what each kind was worth at the start, so a small holding can win.
  const grew = w.movers.flatMap(m => { const base = new D(start.categories[m.category]?.value ?? 0); return base.gt(0) && m.gain.gt(0) ? [{ c: m.category, p: m.gain.div(base).times(100) }] : []; }).sort((a, b) => b.p.cmp(a.p))[0];
  if (grew && grew.p.gte(0.05)) add('kind', pct(grew.p, f, true), `أحسن نوع عندك: ${CATEGORY[grew.c][0]}`, `my best kind of asset: ${CATEGORY[grew.c][1].toLowerCase()}`, 'up');
  const owed = new D(start.totalLiabilities), less = owed.gt(0) ? owed.minus(end.totalLiabilities).div(owed).times(100) : new D(0);
  if (less.gte(1)) add('debts', pct(less, f), 'من ديونك خلصت', 'of my debts are gone', 'up');
  if (current && x.goalsReached) add('goals', String(x.goalsReached), x.goalsReached === 1 ? 'هدف وصلتله' : 'عدد الأهداف اللي وصلتلها', x.goalsReached === 1 ? 'goal reached' : 'goals reached');
  const streak = Math.max(0, ...x.challenges.filter(c => c.startsOn.startsWith(String(year))).map(c => challengeState(c, x.today).best));
  if (streak > 1) add('streak', String(streak), streak <= 10 ? 'أسابيع توفير ورا بعض' : 'أسبوع توفير ورا بعض', 'weeks of saving in a row');
  const count = x.portfolio.transactions.filter(t => !t.deletedAt && t.date.startsWith(String(year))).length;
  if (count) add('records', String(count), 'عدد المعاملات اللي سجلتها', count === 1 ? 'transaction recorded' : 'transactions recorded');
  return { year, from: start.date, to: end.date, whole: start.date < `${year}-01-05`, facts };
}
export const spanText = (s: Story): Pair => s.whole ? [`سنة ${s.year}`, `${s.year}`] : [`من ${dateText(s.from, 'ar')}`, `Since ${dateText(s.from, 'en')}`];
