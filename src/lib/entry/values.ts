import { digits } from '../format';
import { D } from '../ledger';
import type { Portfolio, Tx } from '../types';
import type { Values } from './form';

/** The answers that would recreate a transaction, for its edit form. */
export function valuesOf(x: Tx, p: Portfolio): Values {
  const a = p.assets.find(y => y.id === x.assetId), num = (s: string | null) => (s ? digits(s, 6, true).replace(/,/g, '') : '');
  return {
    ...(x.type === 'open' ? { gift: x.gift ? 'yes' : 'no', acquiredOn: a?.acquiredOn ?? '', ...(x.making !== null ? { making: x.making === '0' ? '0' : num(x.making) } : {}), ...(x.dayPrice && !x.daySource ? { dayPrice: num(x.dayPrice) } : {}) } : {}),
    type: x.type, date: x.date, assetId: x.assetId ?? '', toAssetId: x.toAssetId ?? '', accountId: x.accountId ?? '', liabilityId: x.liabilityId ?? '',
    name: p.liabilities.find(l => l.id === x.liabilityId)?.name ?? '', currency: x.currency, rate: x.currency === 'EGP' ? '' : num(x.rate),
    quantity: x.quantity ? num(a?.unit === 'own' ? new D(x.quantity).times(100).toFixed() : x.quantity) : '', amount: num(x.amount), fee: num(x.fee), price: num(x.price), cost: num(x.cost), memo: x.memo ?? '',
  };
}
