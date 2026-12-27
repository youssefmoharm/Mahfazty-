// What a family member sees: today's value of the assets someone chose to share, and nothing else. No database here.
import { D, calculate, type Valued } from './ledger';
import type { Pair } from './i18n';
import type { Asset, Market, Tx } from './types';

export interface SharedRecords {
  owner: string;
  assets: { id: string; category: Asset['category']; name: string; unit: Asset['unit']; currency: Asset['currency']; fineness: string | null; form: string | null; price_mode: Asset['priceMode'] }[];
  transactions: { id: string; seq: number; type: Tx['type']; date: string; asset_id: string | null; to_asset_id: string | null; account_id: string | null; quantity: string | null; amount: string | null; currency: Tx['currency']; rate: string; price: string | null; fee: string | null }[];
}
/** Agreed to by the owner each time, and stored word for word. */
export const SHARE_CONSENT: Pair = [
  'موافق إن محفظتى تعرض اسم وقيمة الأصول اللي اخترتها بس للشخص صاحب الإيميل ده، يشوفها من غير ما يقدر يغيّر حاجة. باقي أصولي والتزاماتي ومعاملاتي مش هتظهر له. أقدر أوقف المشاركة في أي وقت.',
  'I agree that Mahfazty shows the name and value of only the assets I chose to the person with this email, who can look but not change anything. My other assets, liabilities and transactions stay hidden from them. I can stop sharing at any time.',
];
const IN = ['sell', 'dividend', 'interest', 'borrow'];
/** Today's value of each shared asset. Money that moved to or from something that was not shared counts as coming from, or going, outside. */
export function sharedView(r: SharedRecords, market: Market): { holdings: Valued[]; total: D; missing: number } {
  const known = new Set(r.assets.map(a => a.id)), blank = { liabilityId: null, cost: null, gift: false, making: null, dayPrice: null, daySource: null, memo: null, createdAt: '', deletedAt: null, edits: 0 };
  const transactions = r.transactions.flatMap((x): Tx[] => {
    const base: Tx = { ...blank, id: x.id, seq: x.seq, type: x.type, date: x.date, assetId: x.asset_id, toAssetId: x.to_asset_id, accountId: x.account_id, quantity: x.quantity, amount: x.amount, currency: x.currency, rate: x.rate, price: x.price, fee: x.fee };
    if (x.type === 'transfer') return x.asset_id && x.to_asset_id ? [base] : [{ ...base, type: x.asset_id ? 'withdraw' : 'deposit', assetId: x.asset_id ?? x.to_asset_id, toAssetId: null }];
    if (x.asset_id) return [base];
    const net = x.type === 'sell' ? new D(x.amount!).minus(x.fee ?? 0) : new D(x.amount!).plus(x.fee ?? 0);
    return [{ ...base, type: IN.includes(x.type) ? 'deposit' : 'withdraw', assetId: x.account_id, accountId: null, quantity: null, fee: null, amount: net.toFixed(2) }];
  }).filter(x => known.has(x.assetId!));
  const assets = r.assets.map((a): Asset => ({ id: a.id, category: a.category, name: a.name, unit: a.unit, currency: a.currency, fineness: a.fineness, form: a.form, kind: null, location: null, acquiredOn: null, priceMode: a.price_mode }));
  const t = calculate({ assets, liabilities: [], transactions }, market);
  return { holdings: t.holdings.filter(h => h.position.quantity.gt(0)), total: t.totalAssets, missing: t.missing.length };
}
