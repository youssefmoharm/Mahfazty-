// Goes through the transactions in order and keeps what each one leaves behind. What a type of transaction does is in rules.ts.
import type { Portfolio, Tx } from '../types';
import { emptyDebt, emptyPosition, putIn, takeOut, type Debt, type Position } from './holding';
import { D, ZERO, dec, isPound, money } from './money';
import { RULES } from './rules';

export type { Debt, Position } from './holding';
export interface Problem { tx: Tx; assetId?: string; liabilityId?: string }

export interface Ledger {
  positions: Map<string, Position>;
  debts: Map<string, Debt>;
  /** Gain or loss in pounds of each sale whose cost is known. */
  saleGains: Map<string, D>;
  contributed: D;
  contributedByMonth: Map<string, D>;
  /** Transactions that would take a holding, an account or a debt below zero. */
  problems: Problem[];
}

export function replay(p: Portfolio, until = '9999-12-31'): Ledger {
  const positions = new Map<string, Position>(p.assets.map(a => [a.id, emptyPosition(isPound(a))]));
  const debts = new Map<string, Debt>(p.liabilities.map(l => [l.id, emptyDebt()]));
  const assets = new Map(p.assets.map(a => [a.id, a]));
  const saleGains = new Map<string, D>(), contributedByMonth = new Map<string, D>(), problems: Problem[] = [];
  let contributed = ZERO;

  const live = p.transactions.filter(x => !x.deletedAt && x.date <= until)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq));

  for (const x of live) {
    const need = <T>(found: T | undefined): T => { if (!found) throw new Error(`Transaction ${x.id} points at a missing record`); return found; };
    const rate = dec(x.rate), pounds = (v: D) => money(v.times(rate));
    const pos = x.assetId ? need(positions.get(x.assetId)) : null, asset = x.assetId ? need(assets.get(x.assetId)) : null, debt = x.liabilityId ? need(debts.get(x.liabilityId)) : null;

    RULES[x.type]({
      tx: x, amount: dec(x.amount), fee: dec(x.fee), quantity: dec(x.quantity), rate, pounds,
      asset: () => need(asset ?? undefined), position: () => need(pos ?? undefined), target: () => need(positions.get(x.toAssetId!)), debt: () => need(debt ?? undefined),
      outside: v => {
        const m = x.date.slice(0, 7);
        contributed = contributed.plus(v);
        contributedByMonth.set(m, (contributedByMonth.get(m) ?? ZERO).plus(v));
      },
      account: v => {
        const acc = need(positions.get(x.accountId!)), pound = isPound(need(assets.get(x.accountId!))), value = pounds(v.abs());
        acc.count++;
        if (v.gte(0)) { putIn(acc, v, value); acc.put = acc.put.plus(value); return; }
        const cost = takeOut(acc, v.abs(), pound);
        if (!pound && cost) acc.realised = acc.realised.plus(value.minus(cost));
        acc.put = acc.put.minus(value);
      },
      sold: gain => { saleGains.set(x.id, gain); },
    });

    if (pos) pos.count++;
    if (debt) { debt.count++; if (debt.balance.lt(0)) problems.push({ tx: x, liabilityId: x.liabilityId! }); }
    for (const id of new Set([x.assetId, x.accountId, x.toAssetId])) {
      if (id && positions.get(id)!.quantity.lt(0)) problems.push({ tx: x, assetId: id });
    }
  }
  return { positions, debts, saleGains, contributed, contributedByMonth, problems };
}
