// Suppositions, worked out and never forecast: what would be left if prices moved, and what a fair sale of gold would bring in.
import { D, type Totals } from './ledger';
import type { Category, Currency, Portfolio, Market } from './types';
import { rateOf } from './ledger';

export interface Part { category: Category | 'debt'; currency: Currency; /** In pounds; debts are below zero. */ value: string }
export function partsOf(totals: Totals, p: Portfolio, market: Market): Part[] {
  const out: Part[] = totals.holdings.filter(h => h.value?.gt(0)).map(h => ({ category: h.asset.category, currency: h.asset.currency, value: h.value!.toFixed() }));
  for (const l of p.liabilities) { const b = totals.ledger.debts.get(l.id)?.balance, rate = rateOf(l.currency, market); if (b?.gt(0) && rate) out.push({ category: 'debt', currency: l.currency, value: b.times(rate).neg().toFixed() }); }
  return out;
}
export interface Moves { gold: number; silver: number; dollar: number; property: number; shares: number; /** Gold and silver are priced in dollars, so their price here follows the dollar too. */ linked: boolean; monthly: string; months: number }
export const STILL: Moves = { gold: 0, silver: 0, dollar: 0, property: 0, shares: 0, linked: true, monthly: '0', months: 12 };
export type Reason = 'gold' | 'silver' | 'dollar' | 'property' | 'shares' | 'saving';
/** Net worth after the moves, and how much each kind of thing changed it. */
export function imagine(parts: Part[], m: Moves): { before: D; after: D; changes: [Reason, D][] } {
  const by = new Map<Reason, D>(), add = (k: Reason, x: D) => { if (!x.isZero()) by.set(k, (by.get(k) ?? new D(0)).plus(x)); }, up = (n: number) => new D(n).div(100).plus(1);
  let before = new D(0);
  for (const x of parts) {
    const v = new D(x.value), metal = x.category === 'gold' || x.category === 'silver', own = metal ? m[x.category as 'gold'] : x.category === 'real_estate' ? m.property : x.category === 'stocks' || x.category === 'funds' ? m.shares : 0;
    const fx = (metal ? m.linked : x.currency !== 'EGP') ? m.dollar : 0; before = before.plus(v);
    add(metal ? (x.category as Reason) : x.category === 'real_estate' ? 'property' : x.category === 'stocks' || x.category === 'funds' ? 'shares' : 'dollar', v.times(up(own)).times(up(fx)).minus(v));
  }
  add('saving', new D(m.monthly).times(m.months));
  const changes = [...by]; return { before, after: changes.reduce((s, [, x]) => s.plus(x), before), changes };
}

export interface Sale { metal: D; cut: D; gets: D; /** Null when what was paid is not known. */ gain: D | null; paid: D | null; /** Price a gram at which the sale brings back exactly what was paid. */ even: D | null; /** How far today's price has to move to get there, in percent. */ away: D | null }
/** Selling some grams at today's metal price, less what the shop keeps: a part in percent, or pounds a gram. */
export function sale(x: { grams: D; price: D; costPerGram: D | null }, cut: { kind: 'percent' | 'gram'; amount: D }): Sale | null {
  if (!x.grams.gt(0) || !x.price.gt(0) || cut.amount.lt(0) || (cut.kind === 'percent' ? cut.amount.gte(100) : cut.amount.gte(x.price))) return null;
  const metal = x.grams.times(x.price), off = cut.kind === 'percent' ? metal.times(cut.amount).div(100) : x.grams.times(cut.amount), gets = metal.minus(off), paid = x.costPerGram?.times(x.grams) ?? null;
  const even = x.costPerGram === null ? null : cut.kind === 'percent' ? x.costPerGram.div(new D(1).minus(cut.amount.div(100))) : x.costPerGram.plus(cut.amount);
  return { metal, cut: off, gets, paid, gain: paid && gets.minus(paid), even, away: even && even.div(x.price).minus(1).times(100) };
}
