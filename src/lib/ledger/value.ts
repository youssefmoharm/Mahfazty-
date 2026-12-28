// What one holding is worth, from the stored prices or the last price the person entered.
import { isSaved, type Asset, type DayPrices, type Market, type MarketSymbol } from '../types';
import { D, ZERO, isPound, money, rateOf } from './money';
import type { Position } from './holding';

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
