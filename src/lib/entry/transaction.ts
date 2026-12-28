import { calculate, D, isPound, rateOf, type Totals } from '../ledger';
import { newTx, nextSeq } from '../transactions';
import { CURRENCIES, TX_TYPES, isSaved, type Asset, type Currency, type Liability, type Portfolio, type Tx, type TxType } from '../types';
import { NAME, reader, type Context, type Prepared, type Reader, type Values } from './form';
import { fieldOf, ownProblem, problemText } from './problems';
import { readPurchase } from './purchase';

/** What each type of transaction asks for. A new type is described here, and the steps below read it. */
interface Kind {
  /** What it is about: an asset the person has, a debt it starts, or a debt it pays. */
  about: 'asset' | 'new debt' | 'debt';
  /** Says how much money moved, or what one unit was worth. */
  says: 'amount' | 'price';
  /** Its money can come from or go to one of the person's own accounts. */
  account?: true;
  cashOnly?: true;
  notPounds?: true;
  /** Certificates, circles and loans have a page of their own for it: always, or only when it is new. */
  notSaved?: 'always' | 'new';
  quantity?: true;
  fee?: true;
}
const KINDS: Record<TxType, Kind> = {
  open: { about: 'asset', says: 'price', quantity: true },
  buy: { about: 'asset', says: 'amount', account: true, notPounds: true, notSaved: 'new', quantity: true, fee: true },
  sell: { about: 'asset', says: 'amount', account: true, notPounds: true, quantity: true, fee: true },
  deposit: { about: 'asset', says: 'amount', cashOnly: true },
  withdraw: { about: 'asset', says: 'amount', cashOnly: true },
  transfer: { about: 'asset', says: 'amount', cashOnly: true },
  dividend: { about: 'asset', says: 'amount', account: true, notSaved: 'always' },
  interest: { about: 'asset', says: 'amount', account: true },
  fee: { about: 'asset', says: 'amount', account: true },
  value: { about: 'asset', says: 'price', notPounds: true, notSaved: 'always' },
  borrow: { about: 'new debt', says: 'amount', account: true },
  repay: { about: 'debt', says: 'amount', account: true, fee: true },
};
/** Transactions whose money can come from or go to one of the person's own accounts. */
export const USES_ACCOUNT: TxType[] = TX_TYPES.filter(k => KINDS[k].account);
export const cashOf = (p: Portfolio, totals: Totals) => p.assets.filter(a => a.category === 'cash' && totals.ledger.positions.get(a.id)!.count > 0);

/** The currency of a transaction: set by the account, the cash or the debt involved, and chosen only when none of them decides. */
export function currencyFor(type: TxType, v: Values, p: Portfolio): { currency: Currency; fixed: boolean } {
  const find = (id: string | undefined) => p.assets.find(a => a.id === id);
  const debt = type === 'repay' ? p.liabilities.find(l => l.id === v.liabilityId) : undefined;
  if (debt) return { currency: debt.currency, fixed: true };
  if (KINDS[type].cashOnly) return { currency: find(v.assetId)?.currency ?? 'EGP', fixed: true };
  const account = KINDS[type].account ? find(v.accountId) : undefined;
  if (account) return { currency: account.currency, fixed: true };
  return { currency: CURRENCIES.find(x => x === v.currency) ?? 'EGP', fixed: false };
}

/** The transaction being filled in, and the records around it that it changes. */
interface Draft { type: TxType; x: Tx; r: Reader; v: Values; c: Context; editing?: Tx; asset?: Asset; liabilities: Liability[]; liability?: Liability; /** The asset with a new purchase date. */ bought?: Asset }
const assetIn = (p: Portfolio, id: string | null | undefined) => p.assets.find(a => a.id === id);

/** Which asset or debt it is about. */
function readSubject(d: Draft, ids: { liability: string }) {
  const { x, r: { errors, t }, v, c: { portfolio: p }, editing } = d;
  if (KINDS[d.type].about === 'new debt') {
    const name = d.r.text('name'), old = editing && p.liabilities.find(l => l.id === editing.liabilityId);
    if (!name) errors.name = t(NAME);
    const liability = d.liability = { id: old?.id ?? ids.liability, name: name ?? '', currency: old?.currency ?? currencyFor(d.type, v, p).currency };
    d.liabilities = old ? p.liabilities.map(l => (l.id === old.id ? liability : l)) : [...p.liabilities, liability];
    x.liabilityId = liability.id;
  } else if (KINDS[d.type].about === 'debt') {
    if (!p.liabilities.some(l => l.id === v.liabilityId)) errors.liabilityId = t(['اختار الالتزام.', 'Choose a liability.']);
    else x.liabilityId = v.liabilityId!;
  } else if (!d.asset) errors.assetId = t(['اختار أصل.', 'Choose an asset.']);
  else x.assetId = d.asset.id;
}
/** Whether this type can be recorded on this asset at all. */
function checkAsset({ type, asset, editing, x, v, c, r: { errors, t } }: Draft) {
  const kind = KINDS[type];
  if (asset && kind.cashOnly && asset.category !== 'cash') errors.assetId = t(['اختار حساب نقدي.', 'Choose a cash account.']);
  if (asset && isSaved(asset) && (kind.notSaved === 'always' || (kind.notSaved === 'new' && !editing))) errors.assetId = t(['الشهادات والجمعيات والسلف بتتسجل من صفحتها.', 'Certificates, circles and loans are recorded from their own page.']);
  if (asset && kind.notPounds && isPound(asset)) errors.assetId = t(['الجنيه بيتسجل إيداع أو سحب.', 'Pounds are recorded as a deposit or a withdrawal.']);
  if (type === 'transfer') {
    const to = assetIn(c.portfolio, v.toAssetId);
    if (!to || to.category !== 'cash' || to.id === asset?.id || to.currency !== asset?.currency) errors.toAssetId = t(['محتاج حساب تاني بنفس العملة.', 'You need another account in the same currency.']);
    else x.toAssetId = to.id;
  }
}
function readQuantity({ x, r, asset }: Draft) {
  x.quantity = r.number('quantity', asset?.unit === 'money' ? 2 : 6);
  if (x.quantity && asset?.unit === 'own') x.quantity = new D(x.quantity).div(100).toDecimalPlaces(6).toFixed();
}
function readPrice(d: Draft) {
  const { type, x, r, v, c, asset, editing } = d, saved = !!asset && isSaved(asset);
  x.price = asset && (saved || isPound(asset)) ? '1' : r.number('price', 6);
  if (type === 'open' && saved) x.cost = asset.currency === 'EGP' ? x.quantity : r.number('cost', 2);
  else if (type === 'open' && asset && !isPound(asset)) { d.bought = { ...asset }; readPurchase(r, v, c, d.bought, x); }
  if (type === 'value' && asset && asset.category !== 'cash') { x.currency = asset.currency; x.rate = editing?.currency === asset.currency ? editing.rate : rateOf(asset.currency, c.market)?.toFixed() ?? '1'; }
}
/** The money that moved, the account it moved through, and its currency. */
function readAmount({ type, x, r, v, c, liabilities }: Draft) {
  const { errors, t } = r, p = c.portfolio, kind = KINDS[type];
  x.amount = r.number('amount', 2);
  if (kind.fee) x.fee = r.number('fee', 2, false);
  if (kind.account && v.accountId) {
    const account = assetIn(p, v.accountId);
    if (!account || account.category !== 'cash') errors.accountId = t(['اختار حساب نقدي.', 'Choose a cash account.']);
    else if (account.id === x.assetId && kind.quantity) errors.accountId = t(['اختار حساب تاني.', 'Choose a different account.']);
    else x.accountId = account.id;
  }
  x.currency = currencyFor(type, v, { ...p, liabilities }).currency;
  const owed = liabilities.find(l => l.id === x.liabilityId), account = assetIn(p, x.accountId);
  if (owed && account && account.currency !== owed.currency) errors.accountId = t(['اختار حساب بنفس عملة الالتزام.', 'Choose an account in the liability’s currency.']);
  if (owed && owed.currency !== x.currency) errors.accountId ??= t(['عملة الالتزام مش هتتغير بعد التسجيل.', 'A liability’s currency can’t change once it is recorded.']);
  x.rate = x.currency === 'EGP' ? '1' : r.number('rate', 6) ?? '1';
}
/** The person's assets after it: a price typed by hand stays in force until they go back to the market price. */
function assetsAfter({ type, asset, bought, c: { portfolio: p } }: Draft): Asset[] {
  const changed = type === 'value' && asset!.priceMode === 'market' ? { ...asset!, priceMode: 'manual' as const } : bought;
  return changed ? p.assets.map(a => (a.id === changed.id ? changed : a)) : p.assets;
}
const sameAs = (x: Tx) => (y: Tx) => y.type === x.type && y.date === x.date && y.assetId === x.assetId && y.toAssetId === x.toAssetId && (KINDS[x.type].about === 'new debt' || y.liabilityId === x.liabilityId)
  && [[y.amount, x.amount], [y.quantity, x.quantity], [y.price, x.price]].every(([a, b]) => (a && b ? new D(a).eq(b) : a === b));

/** Turns the answers into a transaction, new or edited, and checks that the whole history still holds together. */
export function prepareTx(v: Values, ids: { tx: string; liability: string }, c: Context, editing?: Tx): Prepared {
  const r = reader(v, c), { errors, t } = r, p = c.portfolio, type = editing?.type ?? TX_TYPES.find(k => k === v.type);
  if (!type || (type === 'open' && !editing)) return { errors: { type: t(['اختار نوع المعاملة.', 'Choose a type.']) } };
  const x = editing ? { ...editing, edits: editing.edits + 1 } : newTx(ids.tx, type, c.today, nextSeq(p));
  const date = r.day('date'); if (date) x.date = date;
  x.memo = r.text('memo', 200); x.fee = null; x.accountId = null;

  const d: Draft = { type, x, r, v, c, editing, asset: assetIn(p, v.assetId), liabilities: p.liabilities };
  readSubject(d, ids);
  checkAsset(d);
  if (KINDS[type].quantity) readQuantity(d);
  if (KINDS[type].says === 'price') readPrice(d); else readAmount(d);
  if (Object.keys(errors).length) return { errors };

  const next: Portfolio = { assets: assetsAfter(d), liabilities: d.liabilities, transactions: editing ? p.transactions.map(y => (y.id === x.id ? x : y)) : [...p.transactions, x] };
  const after = calculate(next, c.market), problem = after.ledger.problems[0];
  if (problem) errors[fieldOf(problem, x)] = problem.tx.id === x.id ? ownProblem(problem, next, c) : problemText(problem, next, c.lang);
  return { errors, tx: x, liability: d.liability, asset: d.bought, next, after, twin: !editing && p.transactions.some(y => !y.deletedAt && sameAs(x)(y)) };
}
