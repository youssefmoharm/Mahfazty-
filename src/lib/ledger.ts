// Pure calculations. Holdings, costs, gains and debts are always worked out
// again from the transactions, so an edit or a deletion can never leave a
// total out of step with the history. No database or screen code in this file.
import Decimal from 'decimal.js';
import { isSaved } from './types';
import type { Asset, Category, CategorySnapshot, Currency, DayPrices, Market, MarketSymbol, Portfolio, Snapshot, Tx } from './types';

export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type D = Decimal;
const ZERO = new D(0);
const dec = (x: string | null | undefined) => (x === null || x === undefined ? ZERO : new D(x));
const money = (x: D) => x.toDecimalPlaces(2);
const units = (x: D) => x.toDecimalPlaces(6);

export const isPound = (a: Asset) => a.category === 'cash' && a.currency === 'EGP';

/** Pounds for one unit of a currency, or null when no rate is stored. */
export function rateOf(currency: Currency, market: Market): D | null {
  if (currency === 'EGP') return new D(1);
  const p = market[currency];
  return p ? new D(p.price) : null;
}

export interface Position {
  quantity: D;
  /** Pounds paid for what is still held; null when the person never entered it. */
  cost: D | null;
  realised: D;
  income: D;
  fees: D;
  /** Net money put into this asset, left out when working out a gain over a period. */
  put: D;
  /** The last price the person entered, in the asset's currency, and its date. */
  entered: { price: D; date: string } | null;
  count: number;
}
export interface Debt { balance: D; lastPaid: string | null; count: number }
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
  const positions = new Map<string, Position>(p.assets.map(a => [a.id, {
    quantity: ZERO, cost: isPound(a) ? null : ZERO, realised: ZERO, income: ZERO, fees: ZERO, put: ZERO, entered: null, count: 0,
  }]));
  const debts = new Map<string, Debt>(p.liabilities.map(l => [l.id, { balance: ZERO, lastPaid: null, count: 0 }]));
  const assets = new Map(p.assets.map(a => [a.id, a]));
  const saleGains = new Map<string, D>(), contributedByMonth = new Map<string, D>(), problems: Problem[] = [];
  let contributed = ZERO;

  const need = <T>(x: T | undefined, tx: Tx): T => { if (!x) throw new Error(`Transaction ${tx.id} points at a missing record`); return x; };
  /** Takes units out at average cost, which leaves the average unchanged. */
  const takeOut = (pos: Position, q: D, pound: boolean): D | null => {
    const share = pos.cost === null || !pos.quantity.gt(0) ? null : q.eq(pos.quantity) ? pos.cost : money(pos.cost.times(q).div(pos.quantity));
    pos.quantity = units(pos.quantity.minus(q));
    if (pos.cost !== null && share) pos.cost = pos.cost.minus(share);
    // Nothing is left, so an unknown cost no longer matters.
    if (pos.quantity.isZero() && !pound) pos.cost = ZERO;
    return share;
  };
  const putIn = (pos: Position, q: D, cost: D | null) => {
    pos.quantity = units(pos.quantity.plus(q));
    if (pos.cost !== null) pos.cost = cost === null ? null : pos.cost.plus(cost);
  };

  const live = p.transactions.filter(x => !x.deletedAt && x.date <= until)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq));

  for (const x of live) {
    const rate = dec(x.rate), amount = dec(x.amount), fee = dec(x.fee), q = dec(x.quantity);
    const pounds = (v: D) => money(v.times(rate));
    const pos = x.assetId ? need(positions.get(x.assetId), x) : null;
    const asset = x.assetId ? need(assets.get(x.assetId), x) : null;
    const debt = x.liabilityId ? need(debts.get(x.liabilityId), x) : null;

    // Money entering (+) or leaving (−) the portfolio from outside.
    const outside = (v: D) => {
      const m = x.date.slice(0, 7);
      contributed = contributed.plus(v);
      contributedByMonth.set(m, (contributedByMonth.get(m) ?? ZERO).plus(v));
    };
    // Money moving through one of the person's own accounts, in the transaction's currency.
    const account = (v: D) => {
      const acc = need(positions.get(x.accountId!), x), pound = isPound(need(assets.get(x.accountId!), x)), value = pounds(v.abs());
      acc.count++;
      if (v.gte(0)) { putIn(acc, v, value); acc.put = acc.put.plus(value); return; }
      const cost = takeOut(acc, v.abs(), pound);
      if (!pound && cost) acc.realised = acc.realised.plus(value.minus(cost));
      acc.put = acc.put.minus(value);
    };
    const settle = (v: D, external: D) => (x.accountId ? account(v) : outside(external));
    const enter = () => {
      if (x.price && pos && (!pos.entered || x.date >= pos.entered.date)) pos.entered = { price: new D(x.price), date: x.date };
    };

    switch (x.type) {
      case 'open': {
        const value = money(q.times(dec(x.price)).times(rate));
        putIn(pos!, q, x.cost === null ? null : new D(x.cost)); enter();
        pos!.put = pos!.put.plus(value); outside(value);
        break;
      }
      case 'buy': {
        const paid = pounds(amount.plus(fee));
        putIn(pos!, q, paid); pos!.put = pos!.put.plus(paid);
        settle(amount.plus(fee).neg(), paid);
        break;
      }
      case 'sell': {
        const net = pounds(amount.minus(fee)), cost = takeOut(pos!, q, false);
        if (cost !== null) { const g = net.minus(cost); saleGains.set(x.id, g); pos!.realised = pos!.realised.plus(g); }
        pos!.put = pos!.put.minus(net);
        settle(amount.minus(fee), net.neg());
        break;
      }
      case 'deposit': {
        const v = pounds(amount);
        putIn(pos!, amount, v); pos!.put = pos!.put.plus(v); outside(v);
        break;
      }
      case 'withdraw': {
        const v = pounds(amount), pound = isPound(asset!), cost = takeOut(pos!, amount, pound);
        if (!pound && cost) pos!.realised = pos!.realised.plus(v.minus(cost));
        pos!.put = pos!.put.minus(v); outside(v.neg());
        break;
      }
      // A transfer carries its cost along: no added money and no gain.
      case 'transfer': {
        const to = need(positions.get(x.toAssetId!), x), v = pounds(amount);
        const cost = takeOut(pos!, amount, isPound(asset!));
        putIn(to, amount, cost); to.count++;
        pos!.put = pos!.put.minus(v); to.put = to.put.plus(v);
        break;
      }
      case 'dividend':
      case 'interest': pos!.income = pos!.income.plus(pounds(amount)); if (x.accountId) account(amount); break;
      case 'fee': pos!.fees = pos!.fees.plus(pounds(amount)); if (x.accountId) account(amount.neg()); break;
      case 'value': enter(); break;
      case 'borrow': debt!.balance = debt!.balance.plus(amount); settle(amount, pounds(amount).neg()); break;
      case 'repay':
        debt!.balance = debt!.balance.minus(amount); debt!.lastPaid = x.date;
        // Interest paid from outside never touched the portfolio, so only the principal counts as added.
        settle(amount.plus(fee).neg(), pounds(amount));
        break;
    }
    if (pos) pos.count++;
    if (debt) { debt.count++; if (debt.balance.lt(0)) problems.push({ tx: x, liabilityId: x.liabilityId! }); }
    for (const id of new Set([x.assetId, x.accountId, x.toAssetId])) {
      if (id && positions.get(id)!.quantity.lt(0)) problems.push({ tx: x, assetId: id });
    }
  }
  return { positions, debts, saleGains, contributed, contributedByMonth, problems };
}

export interface Valued {
  asset: Asset;
  position: Position;
  /** Price of one unit in the asset's own currency, and pounds for that currency. */
  price: D | null;
  rate: D | null;
  /** Value in pounds, or null when a price is missing. */
  value: D | null;
  /** Gain in pounds on what is still held, or null when the cost or the price is unknown. */
  gain: D | null;
  /** Where the price came from. */
  source: 'market' | 'entered' | 'none';
  /** Date the price applies to; null for pounds, which need no price. */
  pricedOn: string | null;
  sourceName: string | null;
}

/** Puts a price on one holding. Weight × purity × the price of pure metal; making charges are never included. */
export function value(asset: Asset, position: Position, market: Market): Valued {
  const base = { asset, position };
  if (isPound(asset)) return { ...base, price: new D(1), rate: new D(1), value: money(position.quantity), gain: null, source: 'none', pricedOn: null, sourceName: null };

  // A certificate, a circle or a loan to someone is an amount of money: it only needs a rate when it is in another currency.
  if (isSaved(asset)) {
    const rate = rateOf(asset.currency, market), m = asset.currency === 'EGP' ? null : market[asset.currency], v = position.quantity.isZero() ? ZERO : rate && money(position.quantity.times(rate));
    return { ...base, price: new D(1), rate, value: v, gain: v && position.cost ? v.minus(position.cost) : null, source: m ? 'market' : 'none', pricedOn: m?.observedAt ?? null, sourceName: m?.source ?? null };
  }

  let price: D | null = null, rate = rateOf(asset.currency, market), source: Valued['source'] = 'none', pricedOn: string | null = null, sourceName: string | null = null;
  if (asset.priceMode === 'market') {
    const symbol = (asset.category === 'cash' ? asset.currency : asset.category) as MarketSymbol, m = market[symbol];
    if (m) {
      if (asset.category === 'cash') price = new D(1);
      else { price = new D(m.price).times(asset.fineness ?? 1000).div(1000).toDecimalPlaces(2); rate = new D(1); }
      source = 'market'; pricedOn = m.observedAt; sourceName = m.source;
    }
  } else if (position.entered) {
    // A rate the person entered for foreign cash is already in pounds.
    if (asset.category === 'cash') { price = new D(1); rate = position.entered.price; } else price = position.entered.price;
    source = 'entered'; pricedOn = position.entered.date;
  }
  const v = position.quantity.isZero() ? ZERO : price && rate ? money(position.quantity.times(price).times(rate)) : null;
  return { ...base, price, rate, value: v, gain: v && position.cost ? v.minus(position.cost) : null, source, pricedOn, sourceName };
}

/** Pounds on a past day for one gram at the asset's purity, or for one unit of its currency. */
export function priceOn(a: Pick<Asset, 'category' | 'fineness' | 'currency'>, day: DayPrices | null | undefined): string | null {
  const metal = a.category === 'gold' || a.category === 'silver', p = metal ? day?.prices[a.category as 'gold'] : a.category === 'cash' && a.currency !== 'EGP' ? day?.prices[a.currency] : undefined;
  return p ? new D(p).times(metal ? a.fineness ?? 1000 : 1000).div(1000).toDecimalPlaces(metal ? 2 : 6).toFixed() : null;
}

export interface Purchase {
  paid: D;
  /** What the metal alone was worth on the day. */
  metal: D | null;
  making: D | null;
  /** The making charge was worked out and not entered. */
  worked: boolean;
  /** The price paid was below the metal's value that day, so one of the answers or the day's price is off. */
  short: boolean;
}
/** Splits what was paid for gold or silver into the metal and the making charge. What the person entered wins over a looked-up price. */
export function purchase(x: Pick<Tx, 'cost' | 'quantity' | 'gift' | 'making' | 'dayPrice'>): Purchase | null {
  if (!x.cost || !x.quantity) return null;
  const paid = new D(x.cost), none = { paid, making: null, worked: false, short: false };
  if (x.making !== null) return { ...none, metal: paid.minus(x.making), making: new D(x.making) };
  const metal = x.dayPrice ? money(new D(x.quantity).times(x.dayPrice)) : null;
  if (!metal || x.gift) return { ...none, metal };
  return metal.gt(paid) ? { ...none, metal, short: true } : { paid, metal, making: paid.minus(metal), worked: true, short: false };
}

/** The price per gram on the day that the split rests on. A making charge the person entered outranks a looked-up price, so the price then follows from it. */
export function gramThen(x: Pick<Tx, 'cost' | 'quantity' | 'gift' | 'making' | 'dayPrice' | 'daySource'>): { price: D; looked: boolean } | null {
  if (x.dayPrice && !x.daySource) return { price: new D(x.dayPrice), looked: false };
  const p = x.making !== null ? purchase(x) : null;
  if (p) return { price: p.metal!.div(x.quantity!).toDecimalPlaces(2), looked: false };
  return x.dayPrice ? { price: new D(x.dayPrice), looked: true } : null;
}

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

/** A record of one day's totals. Snapshots are stored and never rebuilt from later prices. */
export function snapshot(p: Portfolio, market: Market, date: string): Snapshot {
  const t = calculate(p, market, date), cats = new Map<Category, { value: D; put: D; income: D }>();
  for (const h of t.holdings) {
    const c = cats.get(h.asset.category) ?? { value: ZERO, put: ZERO, income: ZERO };
    c.value = c.value.plus(h.value ?? 0); c.put = c.put.plus(h.position.put); c.income = c.income.plus(h.position.income).minus(h.position.fees);
    cats.set(h.asset.category, c);
  }
  const categories = Object.fromEntries([...cats].map(([k, c]) => [k, { value: c.value.toFixed(2), put: c.put.toFixed(2), income: c.income.toFixed(2) } satisfies CategorySnapshot]));
  return {
    date, netWorth: t.netWorth.toFixed(2), totalAssets: t.totalAssets.toFixed(2), totalLiabilities: t.totalLiabilities.toFixed(2),
    contributed: t.ledger.contributed.toFixed(2), categories,
    prices: Object.fromEntries(Object.entries(market).map(([k, m]) => [k, m.price])), missing: t.missing.map(m => m.name),
  };
}

export interface Change { from: string; total: D; added: D; rest: D; percent: D | null }

/**
 * Splits the change since a snapshot into money added and everything else. Comparing the two running
 * totals of money added means a transaction entered late, for a day before the snapshot, still counts as money and not as a gain.
 */
export function changeSince(s: Snapshot, now: Totals): Change {
  const start = new D(s.netWorth), total = now.netWorth.minus(start), added = now.ledger.contributed.minus(s.contributed);
  return { from: s.date, total, added, rest: total.minus(added), percent: start.gt(0) ? total.div(start).times(100) : null };
}

/** The latest snapshot on or before a date, but not one so old that it answers a different question. */
export function snapshotNear(all: Snapshot[], date: string, slackDays: number): Snapshot | null {
  const oldest = new Date(Date.parse(date) - slackDays * 864e5).toISOString().slice(0, 10);
  return all.reduce<Snapshot | null>((best, s) => (s.date <= date && s.date >= oldest && (!best || s.date > best.date) ? s : best), null);
}
