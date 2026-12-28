'use server';
// Money lent to people, and cars. Both are ordinary assets with a few dates beside them.
import { isId, prepareAsset } from '@/lib/entry';
import { today, tr } from '@/lib/i18n';
import { D, calculate, rateOf } from '@/lib/ledger';
import { addMonths } from '@/lib/savings';
import { CAR_DATES, type CarDate } from '@/lib/schedule';
import { newTx, nextSeq } from '@/lib/transactions';
import { CURRENCIES, type Asset, type Tx } from '@/lib/types';
import { WRONG_ACCOUNT, broken, cashAccount } from '@/server/accounts';
import { change, clean, full, isFull, type Result } from '@/server/change';
import { reader, reload } from '@/server/form';
import { addAsset, addTx } from '@/server/store/portfolio';
import * as schedule from '@/server/store/schedule';

const NO_RATE = ['سعر العملة دي مش متاح دلوقتي.', 'There is no rate for this currency right now.'] as const;

export async function saveOwed(raw: unknown, assetId: unknown, txId: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang, portfolio, market }) => {
    if (!isId(assetId) || !isId(txId)) return reload(lang);
    if (portfolio.assets.some(a => a.id === assetId)) return { ok: true, id: assetId };
    if (isFull(portfolio)) return full(lang);
    const r = reader(v, lang), name = r.name(), amount = r.number('amount', 1e12), date = r.day('date'), dueOn = v.dueOn ? r.day('dueOn', false) : null, currency = CURRENCIES.find(c => c === v.currency) ?? 'EGP', account = cashAccount(portfolio, v.accountId, currency), rate = rateOf(currency, market);
    if (dueOn && dueOn < date) r.errors.dueOn = r.t(['لازم يبقى بعد يوم السلفة.', 'It has to be after the day you lent it.']);
    if (account === undefined) r.errors.accountId = r.t(WRONG_ACCOUNT);
    if (!rate) r.errors.currency = r.t(NO_RATE);
    if (Object.keys(r.errors).length || !amount || !rate) return { ok: false, errors: r.errors };
    const a: Asset = { id: assetId, category: 'lent', name, unit: 'money', currency, fineness: null, form: null, kind: null, location: null, acquiredOn: date, priceMode: 'manual' }, seq = nextSeq(portfolio);
    const x: Tx = { ...newTx(txId, account ? 'buy' : 'open', account ? date : today(), seq), assetId, quantity: amount, currency, rate: rate.toFixed(6), ...(account ? { accountId: account.id, amount } : { price: '1', cost: new D(amount).times(rate).toFixed(2) }) };
    const bad = broken({ ...portfolio, assets: [...portfolio.assets, a], transactions: [...portfolio.transactions, x] }, lang); if (bad) return bad;
    await addAsset(q, userId, a); await addTx(q, userId, x);
    await schedule.addOwed(q, userId, { assetId, dueOn });
    return { ok: true, id: assetId };
  });
}
/** Money that came back, or more of it lent to the same person. */
export async function moveOwed(kind: unknown, raw: unknown, assetId: unknown, txId: unknown): Promise<Result> {
  const v = clean(raw), back = kind === 'back';
  return change(async ({ q, userId, lang, portfolio, market }) => {
    const a = portfolio.assets.find(x => x.id === assetId && x.category === 'lent'); if (!a || !isId(txId) || (!back && kind !== 'more')) return reload(lang);
    if (portfolio.transactions.some(x => x.id === txId)) return { ok: true, id: a.id };
    if (isFull(portfolio)) return full(lang);
    const r = reader(v, lang), amount = r.number('amount', 1e12), date = r.day('date'), account = cashAccount(portfolio, v.accountId, a.currency), rate = rateOf(a.currency, market), left = calculate(portfolio, market).ledger.positions.get(a.id)!.quantity;
    if (account === undefined) r.errors.accountId = r.t(WRONG_ACCOUNT);
    if (back && amount && left.lt(amount)) r.errors.amount = r.t(['أكتر من اللي فاضل عنده.', 'That is more than is still owed.']);
    if (!rate) r.errors.form = r.t(NO_RATE);
    if (Object.keys(r.errors).length || !amount || !rate) return { ok: false, errors: r.errors };
    const x: Tx = { ...newTx(txId, back ? 'sell' : 'buy', date, nextSeq(portfolio)), assetId: a.id, quantity: amount, amount, currency: a.currency, rate: rate.toFixed(6), accountId: account?.id ?? null };
    const bad = broken({ ...portfolio, transactions: [...portfolio.transactions, x] }, lang); if (bad) return bad;
    await addTx(q, userId, x);
    return { ok: true, id: a.id };
  });
}
export async function dateOwed(raw: unknown, assetId: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang, portfolio }) => {
    if (!isId(assetId) || !portfolio.assets.some(a => a.id === assetId && a.category === 'lent')) return reload(lang);
    const r = reader(v, lang), dueOn = v.dueOn ? r.day('dueOn', false) : null; if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    await schedule.saveOwed(q, userId, { assetId, dueOn });
    return { ok: true, id: assetId };
  });
}

/** The dates of a car the person already has here, or a new car with its value. */
export async function saveCar(raw: unknown, assetId: unknown, txId: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang, portfolio, market }) => {
    if (!isId(assetId) || !isId(txId)) return reload(lang);
    const old = portfolio.assets.find(a => a.id === assetId); if (old && old.category !== 'other') return reload(lang);
    const r = reader(v, lang), day = (k: string) => (v[k] ? r.day(k, false) : null), licence = day('licenceOn'), insurance = day('insuranceOn'), serviced = v.servicedOn ? r.day('servicedOn') : null, every = serviced ? r.whole('serviceEvery', 1, 36) : null;
    const p = old ? null : prepareAsset({ category: 'other', name: v.name ?? '', kind: tr(lang)(['عربية', 'Car']), price: v.price ?? '', cost: v.cost ?? '', acquiredOn: v.acquiredOn ?? '' }, { asset: assetId, tx: txId }, { portfolio, market, today: today(), lang }), errors = { ...r.errors, ...p?.errors };
    if (Object.keys(errors).length) return { ok: false, errors };
    if (p) { if (isFull(portfolio)) return full(lang); await addAsset(q, userId, p.asset!); await addTx(q, userId, p.tx!); }
    await schedule.saveCar(q, userId, { assetId, licenceOn: licence, insuranceOn: insurance, servicedOn: serviced, serviceEvery: every });
    return { ok: true, id: assetId };
  });
}
/** Renewed for another year, or serviced today. */
export const renewCar = async (assetId: unknown, what: unknown): Promise<Result> => change(async ({ q, userId, lang }) => {
  const c = (await schedule.loadSchedule(q, userId)).cars!.find(x => x.assetId === assetId), k = Object.keys(CAR_DATES).find((x): x is CarDate => x === what); if (!c || !k) return reload(lang);
  const from = k === 'licence' ? c.licenceOn : k === 'insurance' ? c.insuranceOn : c.servicedOn; if (!from) return reload(lang);
  let years = 1; while (years < 60 && addMonths(from, years * 12) <= today()) years++;
  await schedule.setCarDate(q, c.assetId, k, k === 'service' ? today() : addMonths(from, years * 12));
  return { ok: true, id: c.assetId };
});
/** Stops following a car's dates. The car stays among the assets. */
export const removeCar = async (assetId: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(assetId)) return reload(lang); await schedule.removeCar(q, assetId); return { ok: true, id: assetId }; });
