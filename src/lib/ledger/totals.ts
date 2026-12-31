// Everything a person has and owes, added up on one day.
import type { Category, Market, Portfolio } from '../types';
import { D, ZERO, money, rateOf } from './money';
import { replay, type Ledger } from './replay';
import { value, type Valued } from './value';

export interface Totals {
  ledger: Ledger;
  holdings: Valued[];
  totalAssets: D;
  totalLiabilities: D;
  netWorth: D;
  /** Cost and gain of holdings where both cost and price are known. */
  knownCost: D;
  unrealised: D;
  realised: D;
  income: D;
  byCategory: Map<Category, D>;
  /** Holdings and debts left out of the totals because nothing says what they are worth. */
  missing: { id: string; name: string; kind: 'asset' | 'liability' }[];
}

export function calculate(p: Portfolio, market: Market, until?: string): Totals {
  const ledger = replay(p, until);
  const holdings = p.assets.filter(a => ledger.positions.get(a.id)!.count > 0).map(a => value(a, ledger.positions.get(a.id)!, market));
  const missing: Totals['missing'] = [], byCategory = new Map<Category, D>();
  let totalAssets = ZERO, totalLiabilities = ZERO, knownCost = ZERO, unrealised = ZERO, realised = ZERO, income = ZERO;
  for (const h of holdings) {
    realised = realised.plus(h.position.realised); income = income.plus(h.position.income);
    if (h.value === null) { missing.push({ id: h.asset.id, name: h.asset.name, kind: 'asset' }); continue; }
    totalAssets = totalAssets.plus(h.value);
    byCategory.set(h.asset.category, (byCategory.get(h.asset.category) ?? ZERO).plus(h.value));
    if (h.gain) { unrealised = unrealised.plus(h.gain); knownCost = knownCost.plus(h.position.cost!); }
  }
  for (const l of p.liabilities) {
    const balance = ledger.debts.get(l.id)!.balance, rate = rateOf(l.currency, market);
    if (balance.isZero()) continue;
    if (!rate) { missing.push({ id: l.id, name: l.name, kind: 'liability' }); continue; }
    totalLiabilities = totalLiabilities.plus(money(balance.times(rate)));
  }
  return { ledger, holdings, totalAssets, totalLiabilities, netWorth: totalAssets.minus(totalLiabilities), knownCost, unrealised, realised, income, byCategory, missing };
}
