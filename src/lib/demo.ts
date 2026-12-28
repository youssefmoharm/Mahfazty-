// The made-up portfolio on the public demo page. It goes through the same calculations as a real one and is never stored.
import { shiftDay, tr, type Lang, type Pair } from './i18n';
import type { Asset, Market, MarketSymbol, Portfolio, Tx } from './types';

const asset = (id: string, name: string, x: Partial<Asset>): Asset => ({ id, category: 'cash', name, unit: 'money', currency: 'EGP', fineness: null, form: null, kind: null, location: null, acquiredOn: null, priceMode: 'market', ...x });
export function demoPortfolio(today: string, lang: Lang): Portfolio {
  const t = tr(lang), n = (p: Pair) => t(p); let seq = 0;
  const tx = (type: Tx['type'], ago: number, x: Partial<Tx>): Tx => ({ id: `demo-${++seq}`, seq, type, date: shiftDay(today, -ago), assetId: null, toAssetId: null, accountId: null, liabilityId: null, quantity: null, amount: null, currency: 'EGP', rate: '1', price: null, cost: null, gift: false, making: null, dayPrice: null, daySource: null, fee: null, memo: null, createdAt: `${today}T00:00:00Z`, deletedAt: null, edits: 0, ...x });
  return {
    assets: [
      asset('flat', n(['نص شقة', 'Half a flat']), { category: 'real_estate', unit: 'own', priceMode: 'manual', acquiredOn: shiftDay(today, -900) }),
      asset('gold', n(['دهب عيار 21', '21K gold']), { category: 'gold', unit: 'gram', fineness: '875', form: 'jewellery', acquiredOn: shiftDay(today, -430) }),
      asset('bank', n(['حساب التوفير', 'Savings account']), {}),
      asset('shares', n(['أسهم شركة', 'Company shares']), { category: 'stocks', unit: 'share', priceMode: 'manual', acquiredOn: shiftDay(today, -300) }),
      asset('usd', n(['دولارات', 'Dollars']), { currency: 'USD', acquiredOn: shiftDay(today, -500) }),
    ],
    liabilities: [{ id: 'car', name: n(['قسط العربية', 'Car loan']), currency: 'EGP' }],
    transactions: [
      tx('open', 60, { assetId: 'flat', quantity: '0.5', price: '3200000', cost: '1100000' }), tx('open', 60, { assetId: 'gold', quantity: '60', price: '5200', cost: '262000' }), tx('open', 60, { assetId: 'bank', quantity: '172000', price: '1' }),
      tx('open', 60, { assetId: 'shares', quantity: '1500', price: '78', cost: '126000' }), tx('open', 60, { assetId: 'usd', quantity: '2000', price: '48', cost: '94000' }), tx('borrow', 60, { liabilityId: 'car', amount: '240000' }),
      tx('repay', 30, { liabilityId: 'car', amount: '12000', accountId: 'bank' }), tx('deposit', 3, { assetId: 'bank', amount: '8000' }),
    ],
  };
}
/** Used only when no price is stored, and labelled as an example wherever it shows. */
export const demoMarket = (today: string, lang: Lang): Market => { const source = tr(lang)(['سعر للمثال', 'Example price']), at = (price: string) => ({ price, source, observedAt: `${today}T09:00:00Z` }); return { gold: at('6000'), silver: at('90'), USD: at('50'), EUR: at('55') }; };
/** Prices a week ago, made up so that the example week has something to tell. */
export const weekAgo = (m: Market): Market => Object.fromEntries(Object.entries(m).map(([k, p]) => [k as MarketSymbol, { ...p, price: (Number(p.price) * (k === 'gold' || k === 'silver' ? 0.982 : 1.004)).toFixed(4) }]));
