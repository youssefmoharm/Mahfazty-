'use server';
import { isId, problemText, type Errors, type Values } from '@/lib/entry';
import { readNumber } from '@/lib/format';
import { shiftDay, today, tr, type Lang } from '@/lib/i18n';
import { D, calculate, rateOf } from '@/lib/ledger';
import { EVERY, PAYS, addMonths, circleState, openCircle, payCircle, receiveCircle, type Certificate, type Circle } from '@/lib/savings';
import { CURRENCIES, type Asset, type Portfolio, type Tx } from '@/lib/types';
import { requirePerson } from '@/server/auth';
import { LIMIT, change, clean, refuse, type Result } from '@/server/change';
import { pricesOf } from '@/server/day-prices';
import type { Query } from '@/server/db';
import { addAsset, addTx, loadPlans } from '@/server/records';

const reload = (lang: Lang) => refuse(lang, 'افتح الصفحة من جديد وجرّب تاني.', 'Reload the page and try again.');
const isDay = (d: string | undefined): d is string => !!d && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d) && d >= '1950-01-01';

function reader(v: Values, lang: Lang) {
  const errors: Errors = {}, t = tr(lang);
  return {
    errors, t,
    number(k: string, max: number, places = 2) {
      const x = readNumber(v[k]), n = x ? new D(x).toDecimalPlaces(places) : null;
      if (!n?.gt(0) || n.gt(max)) { errors[k] = t(n?.gt(max) ? ['الرقم كبير زيادة عن اللازم.', 'That number is too large.'] : ['اكتب رقم أكبر من صفر.', 'Enter a number above zero.']); return null; }
      return n.toFixed();
    },
    whole(k: string, min: number, max: number) {
      const x = readNumber(v[k] || '0'), n = Number(x ?? NaN);
      if (Number.isInteger(n) && n >= min && n <= max) return n;
      errors[k] = t([`اكتب رقم من ${min} لـ ${max}.`, `Enter a number from ${min} to ${max}.`]); return min;
    },
    day(k: string, past = true) {
      const d = v[k];
      if (!isDay(d)) { errors[k] = t(['اختار تاريخ.', 'Choose a date.']); return today(); }
      if (past && d > today()) errors[k] = t(['التاريخ لسه ماجاش.', 'That date is in the future.']);
      return d;
    },
    name(k = 'name') { const n = (v[k] ?? '').trim().slice(0, 60); if (!n) errors[k] = t(['اكتب اسم.', 'Enter a name.']); return n; },
  };
}
const asset = (id: string, name: string, form: 'certificate' | 'circle', currency: Asset['currency'], acquiredOn: string | null): Asset => ({ id, category: 'savings', name, unit: 'money', currency, fineness: null, form, kind: null, location: null, acquiredOn, priceMode: 'manual' });
/** Refuses anything that would take an account, a holding or a debt below zero on any day. */
function broken(p: Portfolio, lang: Lang): Result | null {
  const problem = calculate(p, {}).ledger.problems[0];
  return problem ? { ok: false, errors: { [problem.assetId && problem.assetId === problem.tx.accountId ? 'accountId' : 'form']: problemText(problem, p, lang) } } : null;
}
const cashAccount = (p: Portfolio, id: string | undefined, currency: Asset['currency']) => (id ? p.assets.find(a => a.id === id && a.category === 'cash' && a.currency === currency) : null);
const WRONG_ACCOUNT = ['اختار حساب بنفس العملة.', 'Choose an account in the same currency.'] as const;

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
    if (portfolio.transactions.length >= LIMIT) return refuse(lang, 'وصلت لأقصى عدد معاملات.', 'You have reached the maximum number of transactions.');
    const r = reader(v, lang), name = r.name(), principal = r.number('principal', 1e12), terms = readTerms(v, r), currency = CURRENCIES.find(c => c === v.currency) ?? 'EGP';
    const account = cashAccount(portfolio, v.accountId, currency), rate = currency === 'EGP' ? new D(1) : day?.prices[currency] ? new D(day.prices[currency]!) : rateOf(currency, market);
    if (account === undefined) r.errors.accountId = r.t(WRONG_ACCOUNT);
    if (!rate) r.errors.currency = r.t(['سعر العملة دي مش متاح دلوقتي.', 'There is no rate for this currency right now.']);
    if (Object.keys(r.errors).length || !principal || !rate) return { ok: false, errors: r.errors };
    const a = asset(assetId, name, 'certificate', currency, terms.startsOn), seq = portfolio.transactions.reduce((m, x) => Math.max(m, x.seq), 0) + 1;
    const x: Tx = {
      id: txId, seq, type: account ? 'buy' : 'open', date: account ? terms.startsOn : today(), assetId, toAssetId: null, accountId: account?.id ?? null, liabilityId: null, quantity: principal, amount: account ? principal : null, currency, rate: rate.toFixed(6),
      price: account ? null : '1', cost: account ? null : new D(principal).times(rate).toFixed(2), gift: false, making: null, dayPrice: null, daySource: null, fee: null, memo: null, createdAt: new Date().toISOString(), deletedAt: null, edits: 0,
    };
    const bad = broken({ ...portfolio, assets: [...portfolio.assets, a], transactions: [...portfolio.transactions, x] }, lang); if (bad) return bad;
    await addAsset(q, userId, a); await addTx(q, userId, x);
    await q('insert into app.certificates (asset_id, user_id, rates, pays, starts_on, ends_on) values ($1, $2, $3, $4, $5, $6)', [assetId, userId, terms.rates, terms.pays, terms.startsOn, terms.endsOn]);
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
    const done = await q('update app.certificates set rates = $1, pays = $2, starts_on = $3, ends_on = $4 where asset_id = $5 and user_id = $6', [c.rates, c.pays, c.startsOn, c.endsOn, assetId, userId]);
    await q('update app.assets set acquired_on = $1 where id = $2 and user_id = $3', [c.startsOn, assetId, userId]);
    return done.rowCount ? { ok: true, id: assetId } : reload(lang);
  });
}

export async function saveCircle(values: unknown, ids: unknown): Promise<Result> {
  const v = clean(values), id = clean(ids);
  return change(async ({ q, userId, lang, portfolio }) => {
    const { asset: assetId, liability: liabilityId, tx: txId } = id;
    if (!isId(assetId) || !isId(liabilityId) || !isId(txId)) return reload(lang);
    if (portfolio.assets.some(a => a.id === assetId)) return { ok: true, id: assetId };
    if (portfolio.transactions.length >= LIMIT) return refuse(lang, 'وصلت لأقصى عدد معاملات.', 'You have reached the maximum number of transactions.');
    const r = reader(v, lang), name = r.name(), installment = r.number('installment', 1e9), members = r.whole('members', 2, 100), turn = r.whole('turn', 1, members), paidBefore = r.whole('paidBefore', 0, members), startsOn = r.day('startsOn', false);
    if (startsOn > shiftDay(today(), 366)) r.errors.startsOn = r.t(['التاريخ بعيد أوي.', 'That date is too far away.']);
    if (Object.keys(r.errors).length || !installment) return { ok: false, errors: r.errors };
    const c: Circle = { assetId, liabilityId, installment, every: EVERY.find(x => x === v.every) ?? 'month', members, turn, startsOn, paidBefore, receivedBefore: v.received === 'yes' };
    await addAsset(q, userId, asset(assetId, name, 'circle', 'EGP', null));
    await q("insert into app.liabilities (id, user_id, name, currency) values ($1, $2, $3, 'EGP')", [liabilityId, userId, name]);
    await q('insert into app.circles (asset_id, user_id, liability_id, installment, every, members, turn, starts_on, paid_before, received_before) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)', [assetId, userId, liabilityId, installment, c.every, members, turn, startsOn, paidBefore, c.receivedBefore]);
    const x = openCircle(c, txId, today(), portfolio.transactions.reduce((m, y) => Math.max(m, y.seq), 0) + 1);
    if (x) await addTx(q, userId, x);
    return { ok: true, id: assetId };
  });
}
const circleOf = async (q: Query, userId: string, id: unknown) => (await loadPlans(q, userId)).circles.find(c => c.assetId === id);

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
    await q('update app.circles set turn = $1, starts_on = $2 where asset_id = $3 and user_id = $4', [turn, startsOn, c.assetId, userId]);
    return { ok: true, id: c.assetId };
  });
}
