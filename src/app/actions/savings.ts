'use server';
import { isId, type Values } from '@/lib/entry';
import { shiftDay, today, tr } from '@/lib/i18n';
import { D, rateOf } from '@/lib/ledger';
import { EVERY, PAYS, addMonths, circleState, openCircle, payCircle, receiveCircle, type Certificate, type Circle } from '@/lib/savings';
import { newTx, nextSeq } from '@/lib/transactions';
import { CURRENCIES, type Asset, type Tx } from '@/lib/types';
import { WRONG_ACCOUNT, broken, cashAccount } from '@/server/accounts';
import { requirePerson } from '@/server/auth';
import { change, clean, full, isFull, refuse, type Result } from '@/server/change';
import { isDay, reader, reload } from '@/server/form';
import { pricesOf } from '@/server/day-prices';
import type { Query } from '@/server/db';
import { addAsset, addLiability, addTx, setAcquired } from '@/server/store/portfolio';
import * as plans from '@/server/store/savings';

const asset = (id: string, name: string, form: 'certificate' | 'circle', currency: Asset['currency'], acquiredOn: string | null): Asset => ({ id, category: 'savings', name, unit: 'money', currency, fineness: null, form, kind: null, location: null, acquiredOn, priceMode: 'manual' });
function readTerms(v: Values, r: ReturnType<typeof reader>): Omit<Certificate, 'assetId'> {
  const startsOn = r.day('startsOn'), years = r.whole('years', 1, 10), rates = [r.number('rate1', 100, 3) ?? '0'];
  if (v.steps === 'yes') for (let i = 2; i <= years; i++) rates.push(r.number(`rate${i}`, 100, 3) ?? '0');
  return { startsOn, endsOn: addMonths(startsOn, years * 12), rates, pays: PAYS.find(x => x === v.pays) ?? 'month' };
}

export async function saveCertificate(values: unknown, assetId: unknown, txId: unknown): Promise<Result> {
  const v = clean(values);
  await requirePerson();
  const day = isDay(v.startsOn) && v.currency && v.currency !== 'EGP' ? await pricesOf(v.startsOn).catch(() => null) : null;
  return change(async ({ q, userId, lang, portfolio, market }) => {
    if (!isId(assetId) || !isId(txId)) return reload(lang);
    if (portfolio.assets.some(a => a.id === assetId)) return { ok: true, id: assetId };
    if (isFull(portfolio)) return full(lang);
    const r = reader(v, lang), name = r.name(), principal = r.number('principal', 1e12), terms = readTerms(v, r), currency = CURRENCIES.find(c => c === v.currency) ?? 'EGP';
    const account = cashAccount(portfolio, v.accountId, currency), rate = currency === 'EGP' ? new D(1) : day?.prices[currency] ? new D(day.prices[currency]!) : rateOf(currency, market);
    if (account === undefined) r.errors.accountId = r.t(WRONG_ACCOUNT);
    if (!rate) r.errors.currency = r.t(['سعر العملة دي مش متاح دلوقتي.', 'There is no rate for this currency right now.']);
    if (Object.keys(r.errors).length || !principal || !rate) return { ok: false, errors: r.errors };
    const a = asset(assetId, name, 'certificate', currency, terms.startsOn);
    const x: Tx = { ...newTx(txId, account ? 'buy' : 'open', account ? terms.startsOn : today(), nextSeq(portfolio)), assetId, quantity: principal, currency, rate: rate.toFixed(6), ...(account ? { accountId: account.id, amount: principal } : { price: '1', cost: new D(principal).times(rate).toFixed(2) }) };
    const bad = broken({ ...portfolio, assets: [...portfolio.assets, a], transactions: [...portfolio.transactions, x] }, lang); if (bad) return bad;
    await addAsset(q, userId, a); await addTx(q, userId, x);
    await plans.addCertificate(q, userId, { assetId, ...terms });
    return { ok: true, id: assetId };
  });
}
/** Changes what the bank agreed to: the rates, when it pays and the dates. The money already recorded stays as it is. */
export async function changeCertificate(values: unknown, assetId: unknown): Promise<Result> {
  const v = clean(values);
  return change(async ({ q, userId, lang }) => {
    if (!isId(assetId)) return reload(lang);
    const r = reader(v, lang), c = readTerms(v, r);
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    const done = await plans.changeCertificate(q, userId, { assetId, ...c });
    await setAcquired(q, userId, assetId, c.startsOn);
    return done ? { ok: true, id: assetId } : reload(lang);
  });
}

export async function saveCircle(values: unknown, ids: unknown): Promise<Result> {
  const v = clean(values), id = clean(ids);
  return change(async ({ q, userId, lang, portfolio }) => {
    const { asset: assetId, liability: liabilityId, tx: txId } = id;
    if (!isId(assetId) || !isId(liabilityId) || !isId(txId)) return reload(lang);
    if (portfolio.assets.some(a => a.id === assetId)) return { ok: true, id: assetId };
    if (isFull(portfolio)) return full(lang);
    const r = reader(v, lang), name = r.name(), installment = r.number('installment', 1e9), members = r.whole('members', 2, 100), turn = r.whole('turn', 1, members), paidBefore = r.whole('paidBefore', 0, members), startsOn = r.day('startsOn', false);
    if (startsOn > shiftDay(today(), 366)) r.errors.startsOn = r.t(['التاريخ بعيد أوي.', 'That date is too far away.']);
    if (Object.keys(r.errors).length || !installment) return { ok: false, errors: r.errors };
    const c: Circle = { assetId, liabilityId, installment, every: EVERY.find(x => x === v.every) ?? 'month', members, turn, startsOn, paidBefore, receivedBefore: v.received === 'yes' };
    await addAsset(q, userId, asset(assetId, name, 'circle', 'EGP', null));
    await addLiability(q, userId, { id: liabilityId, name, currency: 'EGP' });
    await plans.addCircle(q, userId, c);
    const x = openCircle(c, txId, today(), nextSeq(portfolio));
    if (x) await addTx(q, userId, x);
    return { ok: true, id: assetId };
  });
}
const circleOf = async (q: Query, userId: string, id: unknown) => (await plans.loadPlans(q, userId)).circles.find(c => c.assetId === id);

/** Records one payment, or the day the whole sum was received. */
export async function moveCircle(kind: unknown, assetId: unknown, ids: unknown, date: unknown, accountId: unknown, paid: unknown): Promise<Result> {
  const id = clean(ids);
  return change(async ({ q, userId, lang, portfolio }) => {
    const c = await circleOf(q, userId, assetId), on = typeof date === 'string' ? date : '';
    if (!c || !isId(id.a) || !isId(id.b)) return reload(lang);
    if (portfolio.transactions.some(x => x.id === id.a || x.id === id.b)) return { ok: true, id: c.assetId };
    const s = circleState(c, portfolio, today()), account = cashAccount(portfolio, typeof accountId === 'string' ? accountId : '', 'EGP');
    if (!isDay(on) || on > today()) return { ok: false, errors: { form: tr(lang)(['راجع التاريخ.', 'Check the date.']) } };
    if (account === undefined) return { ok: false, errors: { form: tr(lang)(WRONG_ACCOUNT) } };
    // The page showed another number of payments: something was recorded elsewhere since.
    if (paid !== s.paid || (kind === 'pay' ? s.paid >= c.members : s.received)) return refuse(lang, 'الجمعية اتغيرت من مكان تاني. حدّث الصفحة.', 'This circle was changed somewhere else. Reload the page.');
    const list = kind === 'pay' ? [payCircle(c, portfolio, id.a, on, account?.id ?? null)] : receiveCircle(c, portfolio, [id.a, id.b], on, account?.id ?? null);
    const bad = broken({ ...portfolio, transactions: [...portfolio.transactions, ...list] }, lang); if (bad) return bad;
    for (const x of list) await addTx(q, userId, x);
    return { ok: true, id: c.assetId };
  });
}
/** People swap turns, and dates slip. Payments already recorded stay. */
export async function changeCircle(values: unknown, assetId: unknown): Promise<Result> {
  const v = clean(values);
  return change(async ({ q, userId, lang }) => {
    const c = await circleOf(q, userId, assetId); if (!c) return reload(lang);
    const r = reader(v, lang), turn = r.whole('turn', 1, c.members), startsOn = r.day('startsOn', false);
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    await plans.changeCircle(q, userId, { assetId: c.assetId, turn, startsOn });
    return { ok: true, id: c.assetId };
  });
}
