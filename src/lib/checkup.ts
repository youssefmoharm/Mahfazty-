// The money check-up: a score, the months an emergency fund lasts, and how far the split has moved from the one the person chose.
// The score is Mahfazty's own rule of thumb, shown with its parts. It describes a position and never recommends an investment.
import type { Alert } from './alerts';
import type { Fmt } from './format';
import { CATEGORY, monthsText, type Pair } from './i18n';
import { D, type Totals } from './ledger';
import { CATEGORIES, type Category } from './types';

export type Mix = Partial<Record<Category, number>>;
export interface Checkup { /** What a month costs, installments included. */ monthly: string | null; /** Months to keep in cash. */ months: number; mix: Mix | null; /** Points away from the target before it is worth a mention. */ drift: number }
export const BLANK: Checkup = { monthly: null, months: 6, mix: null, drift: 5 };
export const MONTHS = [3, 6, 9, 12], DRIFTS = [3, 5, 10];

const ZERO = new D(0), clamp = (x: D) => D.max(0, D.min(1, x));
export interface Fund { cash: D; months: D; target: D; left: D; /** Certificates and circles, which take time to turn into cash. */ locked: D }
/** How long the cash lasts. Null until the person says what a month costs. */
export function fund(c: Checkup, totals: Totals): Fund | null {
  if (!c.monthly) return null;
  const cash = totals.byCategory.get('cash') ?? ZERO, target = new D(c.monthly).times(c.months);
  return { cash, months: cash.div(c.monthly), target, left: D.max(0, target.minus(cash)), locked: totals.byCategory.get('savings') ?? ZERO };
}

export type PartKey = 'savings' | 'debts' | 'spread';
export interface Part { key: PartKey; name: Pair; points: number; of: number; /** Months, or percent. */ now: D }
/** Shares of all assets, in percent: where the points of each part start to go and where they are all gone. */
export const FULL = { debts: 10, spread: 40 }, NONE = { debts: 60, spread: 90 }, OF: Record<PartKey, number> = { savings: 40, debts: 30, spread: 30 };
export interface Score { points: number; parts: Part[]; level: Pair; tone: 'success' | 'information' | 'warning' | 'danger'; step: { part: PartKey | null; text: Pair; href: string; action: Pair } }
export function score(c: Checkup, totals: Totals, f: Fmt): Score | null {
  const e = fund(c, totals);
  if (!e || !totals.totalAssets.gt(0)) return null;
  const owed = totals.totalLiabilities.div(totals.totalAssets).times(100), [kind, most] = [...totals.byCategory].sort((a, b) => b[1].cmp(a[1]))[0]!, top = most.div(totals.totalAssets).times(100);
  const fall = (x: D, k: 'debts' | 'spread') => clamp(new D(NONE[k]).minus(x).div(NONE[k] - FULL[k])), points = (part: D, of: number) => part.times(of).round().toNumber();
  const parts: Part[] = [
    { key: 'savings', name: ['صندوق الطوارئ', 'Emergency fund'], of: OF.savings, points: points(clamp(e.cash.div(e.target)), OF.savings), now: e.months },
    { key: 'debts', name: ['الديون', 'Debts'], of: OF.debts, points: points(fall(owed, 'debts'), OF.debts), now: owed },
    { key: 'spread', name: ['تنوّع أصولك', 'Spread of assets'], of: OF.spread, points: points(fall(top, 'spread'), OF.spread), now: top },
  ];
  const sum = parts.reduce((s, p) => s + p.points, 0), worst = [...parts].sort((a, b) => b.of - b.points - (a.of - a.points))[0]!, unit = f.unit;
  const step: Score['step'] = worst.points === worst.of ? { part: null, text: ['كل حاجة في مكانها. راجعها كل كام شهر، أو لما مصروفك يتغير.', 'Everything is in place. Look again every few months, or when your spending changes.'], href: '/goals', action: ['حدد هدف جديد', 'Set a new goal'] }
    : worst.key === 'savings' ? { part: 'savings', text: [`زوّد ${f.whole(e.left)} ${unit} في الكاش، ويبقى معاك مصروف ${monthsText(c.months)[0]}.`, `Add ${f.whole(e.left)} ${unit} in cash to have ${monthsText(c.months)[1]} of spending.`], href: '/goals/new?for=emergency', action: ['اعملها هدف', 'Make it a goal'] }
    : worst.key === 'debts' ? { part: 'debts', text: [`سدد ${f.whole(totals.totalLiabilities.minus(totals.totalAssets.times(FULL.debts).div(100)))} ${unit} من اللي عليك عشان توصل لـ${FULL.debts}% من أصولك.`, `Pay off ${f.whole(totals.totalLiabilities.minus(totals.totalAssets.times(FULL.debts).div(100)))} ${unit} of what you owe to bring it to ${FULL.debts}% of your assets.`], href: '/debts', action: ['شوف ديونك', 'See your debts'] }
    : { part: 'spread', text: [`${f.percent(top, 0)} من أصولك في ${CATEGORY[kind][0]}. أي حاجة تحوّشها بعد كده في نوع تاني بتقلل النسبة دي.`, `${f.percent(top, 0)} of your assets are in ${CATEGORY[kind][1].toLowerCase()}. Anything you save next in another kind brings that down.`], href: '/checkup/mix', action: ['حدد التوزيع اللي عايزه', 'Choose the split you want'] };
  const [level, tone]: [Pair, Score['tone']] = sum >= 80 ? [['قوي', 'Strong'], 'success'] : sum >= 60 ? [['كويس', 'Good'], 'information'] : sum >= 40 ? [['محتاج شغل', 'Needs some work'], 'warning'] : [['محتاج اهتمام', 'Needs attention'], 'danger'];
  return { points: sum, parts, level, tone, step };
}

export interface MixLine { category: Category; now: D; target: number; /** Points above the target, or below zero. */ diff: D; /** What moving back to the target takes, in pounds. */ amount: D; off: boolean }
export function mixLines(c: Checkup, totals: Totals): MixLine[] {
  if (!c.mix || !totals.totalAssets.gt(0)) return [];
  return CATEGORIES.flatMap((category): MixLine[] => {
    const v = totals.byCategory.get(category) ?? ZERO, target = c.mix![category] ?? 0, now = v.div(totals.totalAssets).times(100), diff = now.minus(target);
    return v.isZero() && !target ? [] : [{ category, now, target, diff, amount: totals.totalAssets.times(target).div(100).minus(v), off: diff.abs().gte(c.drift) }];
  }).sort((a, b) => b.target - a.target || b.now.cmp(a.now));
}
/** Today's split in whole percents that add up to exactly 100. */
export function mixNow(totals: Totals): Mix {
  if (!totals.totalAssets.gt(0)) return {};
  const all = [...totals.byCategory].filter(([, v]) => v.gt(0)).map(([k, v]) => { const x = v.div(totals.totalAssets).times(100), n = x.floor().toNumber(); return { k, n, rest: x.minus(n) }; });
  let left = 100 - all.reduce((s, x) => s + x.n, 0); for (const x of [...all].sort((a, b) => b.rest.cmp(a.rest))) if (left-- > 0) x.n++;
  return Object.fromEntries(all.filter(x => x.n).map(x => [x.k, x.n]));
}
/** Keeps only whole percents of real kinds that add up to 100. */
export function readMix(x: unknown): Mix | null {
  if (!x || typeof x !== 'object') return null;
  const all = CATEGORIES.map(k => [k, Number((x as Record<string, unknown>)[k] ?? 0)] as const);
  return all.every(([, n]) => Number.isInteger(n) && n >= 0 && n <= 100) && all.reduce((s, [, n]) => s + n, 0) === 100 ? Object.fromEntries(all.filter(([, n]) => n)) : null;
}
export function mixAlert(c: Checkup, totals: Totals): Alert[] {
  // A holding without a price would make every other share look larger than it is.
  if (totals.missing.length) return [];
  const [far] = mixLines(c, totals).filter(l => l.off).sort((a, b) => b.diff.abs().cmp(a.diff.abs()));
  if (!far) return [];
  const now = far.now.toFixed(0), [ar, en] = CATEGORY[far.category];
  return [{ key: `mix-${far.category}`, tone: 'information', title: ['توزيعك بعد عن اللي اخترته', 'Your split has moved from your target'], text: [`${ar}: ${now}% دلوقتي، وأنت اخترت ${far.target}%.`, `${en}: ${now}% now, and you chose ${far.target}%.`], href: '/checkup/mix', action: ['شوف الفرق', 'See the difference'] }];
}
