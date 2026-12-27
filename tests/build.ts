import type { Asset, Liability, Market, Portfolio, Tx } from '@/lib/types';

const asset = (id: string, x: Partial<Asset> = {}): Asset => ({ id, category: 'cash', name: id, unit: 'money', currency: 'EGP', fineness: null, form: null, kind: null, location: null, acquiredOn: null, priceMode: 'market', ...x });
export const ASSETS: Asset[] = [
  asset('bank'), asset('home'),
  asset('usd', { currency: 'USD' }), asset('usd2', { currency: 'USD' }),
  asset('gold', { category: 'gold', unit: 'gram', fineness: '875' }),
  asset('shares', { category: 'stocks', unit: 'share', priceMode: 'manual' }),
  asset('flat', { category: 'real_estate', unit: 'own', priceMode: 'manual' }),
];
export const DEBTS: Liability[] = [{ id: 'loan', name: 'loan', currency: 'EGP' }, { id: 'usdloan', name: 'usdloan', currency: 'USD' }];
const at = (price: string) => ({ price, source: 'test', observedAt: '2026-12-27' });
// 6000 for pure gold makes 21K worth 5250 a gram.
export const MARKET: Market = { gold: at('6000'), silver: at('90'), USD: at('50'), EUR: at('54.2') };

let n = 0;
export type Short = Partial<Omit<Tx, 'type'>> & { type: Tx['type'] };
export const tx = (x: Short): Tx => ({
  id: `t${++n}`, seq: n, date: '2026-12-01', assetId: null, toAssetId: null, accountId: null, liabilityId: null, quantity: null, amount: null,
  currency: 'EGP', rate: '1', price: null, cost: null, gift: false, making: null, dayPrice: null, daySource: null, fee: null, memo: null, createdAt: '2026-12-01T00:00:00Z', deletedAt: null, edits: 0, ...x,
});
export const book = (...list: Short[]): Portfolio => ({ assets: ASSETS, liabilities: DEBTS, transactions: list.map(tx) });
