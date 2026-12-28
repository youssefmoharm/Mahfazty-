import { calculate, D, isPound, rateOf } from '../ledger';
import { CURRENCY, FORM, PURITY, formsOf, purityName, tr, type Pair } from '../i18n';
import { newTx, nextSeq } from '../transactions';
import { CATEGORIES, type Asset, type Category, type Portfolio } from '../types';
import { NAME, reader, type Context, type Prepared, type Values } from './form';
import { readPurchase } from './purchase';

/** Turns the answers into a new asset and its first transaction. */
export function prepareAsset(v: Values, ids: { asset: string; tx: string }, c: Context): Prepared {
  const r = reader(v, c), { errors, t } = r, category = CATEGORIES.find(k => k === v.category) as Category | undefined;
  if (!category || category === 'savings' || category === 'lent') return { errors: { category: t(['اختار نوع الأصل.', 'Choose what kind of asset it is.']) } };
  const metal = category === 'gold' || category === 'silver', whole = category === 'real_estate' || category === 'other';
  const currency = metal || whole ? 'EGP' : r.currency('currency'), typed = r.text('name');
  const asset: Asset = {
    id: ids.asset, category, name: '', unit: metal ? 'gram' : category === 'cash' ? 'money' : category === 'stocks' ? 'share' : category === 'funds' ? 'unit' : 'own',
    currency, fineness: null, form: formsOf(category).find(f => f === v.form) ?? null, kind: category === 'other' ? r.text('kind') : null,
    location: category === 'real_estate' ? r.text('location') : null, acquiredOn: null, priceMode: metal || category === 'cash' ? 'market' : 'manual',
  };
  if (metal) {
    asset.fineness = PURITY[category].find(p => p[0] === v.fineness)?.[0] ?? null;
    if (!asset.fineness) errors.fineness = t(['اختار العيار.', 'Choose the purity.']);
    asset.form ??= 'bars';
  }
  const pound = isPound(asset), tx = newTx(ids.tx, 'open', c.today, nextSeq(c.portfolio));
  tx.assetId = asset.id;

  if (whole) {
    const own = v.own?.trim() ? r.number('own', 4) : '100';
    if (own && new D(own).gt(100)) errors.own = t(['النصيب ماينفعش يزيد عن 100%.', 'A share can’t be more than 100%.']);
    tx.quantity = own && new D(own).div(100).toFixed();
  } else tx.quantity = r.number('quantity', category === 'cash' ? 2 : 6);

  const market = metal ? c.market[category] : category === 'cash' && currency !== 'EGP' ? c.market[currency] : undefined;
  if (pound) tx.price = '1';
  else {
    const followable = metal || category === 'cash', own = r.number('price', 6, !(followable && market));
    if (own) { tx.price = own; asset.priceMode = 'manual'; }
    // The price of the day is written down, so what was added that day never drifts with later prices.
    else if (market) tx.price = new D(market.price).times(asset.fineness ?? 1000).div(1000).toDecimalPlaces(metal ? 2 : 6).toFixed();
  }
  if (!pound && category !== 'cash' && currency !== 'EGP') {
    tx.currency = currency; const rate = rateOf(currency, c.market);
    if (rate) tx.rate = rate.toFixed(); else errors.currency = t(['سعر العملة دي مش متاح دلوقتي.', 'There is no rate for this currency right now.']);
  }
  if (!pound) readPurchase(r, v, c, asset, tx);

  const names = tr(c.lang), purity = purityName(asset);
  asset.name = typed ?? (metal ? `${names(CATEGORY_WORD[category])} ${purity ? names(purity) : ''} ${names(FORM[asset.form!]!)}`.trim() : category === 'cash' ? (pound ? names(['كاش', 'Cash']) : names(CURRENCY[currency])) : '');
  if (!asset.name) errors.name = t(NAME);
  if (Object.keys(errors).length) return { errors };
  const next: Portfolio = { ...c.portfolio, assets: [...c.portfolio.assets, asset], transactions: [...c.portfolio.transactions, tx] };
  return { errors, asset, tx, next, after: calculate(next, c.market) };
}
const CATEGORY_WORD: Record<'gold' | 'silver', Pair> = { gold: ['ذهب', 'Gold'], silver: ['فضة', 'Silver'] };
