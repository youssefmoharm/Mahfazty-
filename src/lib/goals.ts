// Progress towards something the person is saving for, from the assets they chose. No database or screen code here.
import { D, rateOf, type Totals } from './ledger';
import type { Currency, Market } from './types';

export interface Goal { id: string; name: string; target: string; currency: Currency; dueOn: string | null; assets: string[] }
export interface Progress {
  /** Pounds; the target is null while its currency has no rate. */
  saved: D; target: D | null; left: D | null; percent: D | null; done: boolean;
  /** Whole months until the date, at least one, and what each would need. Null without a date, or once it has passed. */
  months: number | null; monthly: D | null; late: boolean;
  /** Chosen assets with no price. */
  missing: string[];
}
export function progress(g: Goal, totals: Totals, market: Market, today: string): Progress {
  const mine = totals.holdings.filter(h => g.assets.includes(h.asset.id) && h.position.quantity.gt(0)), saved = mine.reduce((s, h) => s.plus(h.value ?? 0), new D(0)), rate = rateOf(g.currency, market);
  const target = rate ? new D(g.target).times(rate) : null, left = target ? D.max(0, target.minus(saved)) : null, done = !!left && left.isZero(), late = !!g.dueOn && g.dueOn <= today && !done;
  const months = g.dueOn && g.dueOn > today && !done ? Math.max(1, Math.round((Date.parse(g.dueOn) - Date.parse(today)) / 864e5 / 30.44)) : null;
  return { saved, target, left, percent: target ? D.min(100, saved.div(target).times(100)) : null, done, months, monthly: months && left ? left.div(months) : null, late, missing: mine.filter(h => !h.value).map(h => h.asset.name) };
}
/** Assets counted towards more than one goal, so the same money looks saved twice. */
export const shared = (goals: Goal[]) => new Set(goals.flatMap(g => g.assets).filter((a, i, all) => all.indexOf(a) !== i));
