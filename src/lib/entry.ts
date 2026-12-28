// Reads the forms. The browser runs this to preview a change and the server runs it again,
// on its own copy of the records, before saving anything.
import { calculate, D, isPound, priceOn, rateOf, type Problem, type Totals } from './ledger';
import { FORM, dateText, formsOf, purityName, PURITY, tr, CURRENCY, type Lang, type Pair } from './i18n';
import { digits, readNumber } from './format';
import { CATEGORIES, CURRENCIES, TX_TYPES, isSaved, type Asset, type Category, type Currency, type DayPrices, type Liability, type Market, type Portfolio, type Tx, type TxType } from './types';

export type Values = Record<string, string>;
export type Errors = Record<string, string>;
export interface Context { portfolio: Portfolio; market: Market; today: string; lang: Lang; /** Prices on the purchase date, when they are known. */ day?: DayPrices | null }
export interface Prepared {
  errors: Errors;
  tx?: Tx;
  asset?: Asset;
  liability?: Liability;
  /** The records as they would be after saving, and what they add up to. */
  next?: Portfolio;
  after?: Totals;
  /** An identical transaction already exists on that day. */
  twin?: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isId = (x: unknown): x is string => typeof x === 'string' && UUID.test(x);

const NEED: Pair = ['اكتب رقم أكبر من صفر.', 'Enter a number above zero.'], BAD: Pair = ['الرقم مش واضح. اكتبه بالأرقام بس.', 'That isn’t a number. Use digits only.'];
const BIG: Pair = ['الرقم كبير زيادة عن اللازم.', 'That number is too large.'], NAME: Pair = ['اكتب اسم.', 'Enter a name.'];

function reader(v: Values, c: Context) {
  const errors: Errors = {}, t = tr(c.lang);
  return {
    errors, t,
    number(k: string, places: number, required = true, max = '999999999999', zero = false): string | null {
      const x = readNumber(v[k]);
      if (x === undefined) { errors[k] = t(BAD); return null; }
      const n = x === null ? null : new D(x).toDecimalPlaces(places);
      if (n?.gt(max)) { errors[k] = t(BIG); return null; }
      if (n?.isZero() && zero) return '0';
      if (!n || !n.gt(0)) { if (required) errors[k] = t(NEED); return null; }
      return n.toFixed();
    },
    text: (k: string, max = 60) => (v[k] ?? '').trim().slice(0, max) || null,
    day(k: string, required = true): string | null {
      const d = v[k] ?? '';
      if (!d && !required) return null;
      const real = /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
      if (!real || d < '1950-01-01') { errors[k] = t(['اختار تاريخ.', 'Choose a date.']); return null; }
      if (d > c.today) { errors[k] = t(['التاريخ لسه ماجاش.', 'That date is in the future.']); return null; }
      return d;
    },
    currency: (k: string): Currency => CURRENCIES.find(x => x === v[k]) ?? 'EGP',
  };
}

const blank = (id: string, type: TxType, date: string, seq: number): Tx => ({
  id, seq, type, date, assetId: null, toAssetId: null, accountId: null, liabilityId: null, quantity: null, amount: null,
  currency: 'EGP', rate: '1', price: null, cost: null, gift: false, making: null, dayPrice: null, daySource: null, fee: null, memo: null, createdAt: new Date().toISOString(), deletedAt: null, edits: 0,
});
const lastSeq = (p: Portfolio) => p.transactions.reduce((m, x) => Math.max(m, x.seq), 0) + 1;

/** Reads how an asset was come by. What it cost is always needed, because nothing can say whether it gained without it. */
function readPurchase(r: ReturnType<typeof reader>, v: Values, c: Context, asset: Asset, x: Tx) {
  const metal = asset.unit === 'gram', before = { on: asset.acquiredOn, price: x.dayPrice, source: x.daySource };
  x.gift = v.gift === 'yes'; x.making = x.dayPrice = x.daySource = null;
  const on = asset.acquiredOn = r.day('acquiredOn', metal);
  if (metal) {
    const typed = r.number('dayPrice', 6, false), found = on && c.day?.date === on ? priceOn(asset, c.day) : null;
    if (typed) x.dayPrice = typed;
    else if (found) { x.dayPrice = found; x.daySource = c.day!.source; }
    else if (before.source && before.on === on) { x.dayPrice = before.price; x.daySource = before.source; }
  }
  // A gift of gold is worth its metal on the day, unless the person says otherwise.
  const worth = x.gift && x.dayPrice && x.quantity ? new D(x.dayPrice).times(x.quantity).toDecimalPlaces(2) : null;
  x.cost = r.number('cost', 2, !worth?.gt(0)) ?? (r.errors.cost || !worth ? null : worth.toFixed());
  if (metal && !x.gift) {
    x.making = r.number('making', 2, false, undefined, true);
    if (x.making && x.cost && new D(x.making).gte(x.cost)) r.errors.making = r.t(['المصنعية لازم تكون أقل من اللي دفعته كله.', 'The making charge has to be less than everything you paid.']);
  }
}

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
  const pound = isPound(asset), tx = blank(ids.tx, 'open', c.today, lastSeq(c.portfolio));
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

/** Transactions whose money can come from or go to one of the person's own accounts. */
export const USES_ACCOUNT: TxType[] = ['buy', 'sell', 'dividend', 'interest', 'fee', 'borrow', 'repay'];
export const cashOf = (p: Portfolio, totals: Totals) => p.assets.filter(a => a.category === 'cash' && totals.ledger.positions.get(a.id)!.count > 0);

/** The currency of a transaction: set by the account, the cash or the debt involved, and chosen only when none of them decides. */
export function currencyFor(type: TxType, v: Values, p: Portfolio): { currency: Currency; fixed: boolean } {
  const find = (id: string | undefined) => p.assets.find(a => a.id === id);
  const debt = type === 'repay' ? p.liabilities.find(l => l.id === v.liabilityId) : undefined;
  if (debt) return { currency: debt.currency, fixed: true };
  if (['deposit', 'withdraw', 'transfer'].includes(type)) return { currency: find(v.assetId)?.currency ?? 'EGP', fixed: true };
  const account = USES_ACCOUNT.includes(type) ? find(v.accountId) : undefined;
  if (account) return { currency: account.currency, fixed: true };
  return { currency: CURRENCIES.find(x => x === v.currency) ?? 'EGP', fixed: false };
}

/** Turns the answers into a transaction, new or edited, and checks that the whole history still holds together. */
export function prepareTx(v: Values, ids: { tx: string; liability: string }, c: Context, editing?: Tx): Prepared {
  const r = reader(v, c), { errors, t } = r, p = c.portfolio, type = editing?.type ?? TX_TYPES.find(k => k === v.type);
  if (!type || (type === 'open' && !editing)) return { errors: { type: t(['اختار نوع المعاملة.', 'Choose a type.']) } };
  const find = (id: string | undefined) => p.assets.find(a => a.id === id), asset = find(v.assetId);
  const x = editing ? { ...editing, edits: editing.edits + 1 } : blank(ids.tx, type, c.today, lastSeq(p));
  const date = r.day('date'); if (date) x.date = date;
  x.memo = r.text('memo', 200); x.fee = null; x.accountId = null;
  let liabilities = p.liabilities, liability: Liability | undefined, bought: Asset | undefined;

  if (type === 'borrow') {
    const name = r.text('name'), old = editing && p.liabilities.find(l => l.id === editing.liabilityId);
    if (!name) errors.name = t(NAME);
    liability = { id: old?.id ?? ids.liability, name: name ?? '', currency: old?.currency ?? currencyFor(type, v, p).currency };
    liabilities = old ? p.liabilities.map(l => (l.id === old.id ? liability! : l)) : [...p.liabilities, liability];
    x.liabilityId = liability.id;
  } else if (type === 'repay') {
    if (!p.liabilities.some(l => l.id === v.liabilityId)) errors.liabilityId = t(['اختار الالتزام.', 'Choose a liability.']);
    else x.liabilityId = v.liabilityId!;
  } else if (!asset) errors.assetId = t(['اختار أصل.', 'Choose an asset.']);
  else x.assetId = asset.id;

  if (asset && ['deposit', 'withdraw', 'transfer'].includes(type) && asset.category !== 'cash') errors.assetId = t(['اختار حساب نقدي.', 'Choose a cash account.']);
  if (asset && isSaved(asset) && (type === 'value' || type === 'dividend' || (type === 'buy' && !editing))) errors.assetId = t(['الشهادات والجمعيات والسلف بتتسجل من صفحتها.', 'Certificates, circles and loans are recorded from their own page.']);
  if (asset && ['buy', 'sell', 'value'].includes(type) && isPound(asset)) errors.assetId = t(['الجنيه بيتسجل إيداع أو سحب.', 'Pounds are recorded as a deposit or a withdrawal.']);
  if (type === 'transfer') {
    const to = find(v.toAssetId);
    if (!to || to.category !== 'cash' || to.id === asset?.id || to.currency !== asset?.currency) errors.toAssetId = t(['محتاج حساب تاني بنفس العملة.', 'You need another account in the same currency.']);
    else x.toAssetId = to.id;
  }
  if (type === 'buy' || type === 'sell' || type === 'open') {
    x.quantity = r.number('quantity', asset?.unit === 'money' ? 2 : 6);
    if (x.quantity && asset?.unit === 'own') x.quantity = new D(x.quantity).div(100).toDecimalPlaces(6).toFixed();
  }

  if (type === 'open' || type === 'value') {
    const saved = !!asset && isSaved(asset);
    x.price = asset && (saved || isPound(asset)) ? '1' : r.number('price', 6);
    if (type === 'open' && saved) x.cost = asset.currency === 'EGP' ? x.quantity : r.number('cost', 2);
    else if (type === 'open' && asset && !isPound(asset)) { bought = { ...asset }; readPurchase(r, v, c, bought, x); }
    if (type === 'value' && asset && asset.category !== 'cash') { x.currency = asset.currency; x.rate = editing?.currency === asset.currency ? editing.rate : rateOf(asset.currency, c.market)?.toFixed() ?? '1'; }
  } else {
    x.amount = r.number('amount', 2);
    if (['buy', 'sell', 'repay'].includes(type)) x.fee = r.number('fee', 2, false);
    if (USES_ACCOUNT.includes(type) && v.accountId) {
      const account = find(v.accountId);
      if (!account || account.category !== 'cash') errors.accountId = t(['اختار حساب نقدي.', 'Choose a cash account.']);
      else if (account.id === x.assetId && (type === 'buy' || type === 'sell')) errors.accountId = t(['اختار حساب تاني.', 'Choose a different account.']);
      else x.accountId = account.id;
    }
    x.currency = currencyFor(type, v, { ...p, liabilities }).currency;
    const owed = liabilities.find(l => l.id === x.liabilityId), account = find(x.accountId ?? undefined);
    if (owed && account && account.currency !== owed.currency) errors.accountId = t(['اختار حساب بنفس عملة الالتزام.', 'Choose an account in the liability’s currency.']);
    if (owed && owed.currency !== x.currency) errors.accountId ??= t(['عملة الالتزام مش هتتغير بعد التسجيل.', 'A liability’s currency can’t change once it is recorded.']);
    x.rate = x.currency === 'EGP' ? '1' : r.number('rate', 6) ?? '1';
  }
  if (Object.keys(errors).length) return { errors };

  // A price typed by hand stays in force until the person goes back to the market price.
  const assets = type === 'value' && asset!.priceMode === 'market' ? p.assets.map(a => (a.id === asset!.id ? { ...a, priceMode: 'manual' as const } : a)) : bought ? p.assets.map(a => (a.id === bought!.id ? bought! : a)) : p.assets;
  const next: Portfolio = { assets, liabilities, transactions: editing ? p.transactions.map(y => (y.id === x.id ? x : y)) : [...p.transactions, x] };
  const after = calculate(next, c.market), problem = after.ledger.problems[0];
  if (problem) errors[fieldOf(problem, x)] = problem.tx.id === x.id ? ownProblem(problem, next, c) : problemText(problem, next, c.lang);
  const same = (y: Tx) => y.type === x.type && y.date === x.date && y.assetId === x.assetId && y.toAssetId === x.toAssetId && (type === 'borrow' || y.liabilityId === x.liabilityId)
    && [[y.amount, x.amount], [y.quantity, x.quantity], [y.price, x.price]].every(([a, b]) => (a && b ? new D(a).eq(b) : a === b));
  return { errors, tx: x, liability, asset: bought, next, after, twin: !editing && p.transactions.some(y => !y.deletedAt && same(y)) };
}

function fieldOf(p: Problem, x: Tx) {
  if (p.assetId && p.assetId === x.accountId) return 'accountId';
  return p.assetId && p.assetId === x.assetId && x.quantity ? 'quantity' : 'amount';
}
function ownProblem(p: Problem, next: Portfolio, c: Context) {
  const t = tr(c.lang);
  if (p.liabilityId) return t(['أكبر من المتبقي عليك في اليوم ده.', 'That is more than you owed on that day.']);
  const name = next.assets.find(a => a.id === p.assetId)!.name, day = dateText(p.tx.date, c.lang);
  return t([`«${name}» مكانش فيه كفاية يوم ${day}.`, `“${name}” did not have enough on ${day}.`]);
}
export function problemText(p: Problem, next: Portfolio, lang: Lang) {
  const t = tr(lang), day = dateText(p.tx.date, lang), name = p.liabilityId ? next.liabilities.find(l => l.id === p.liabilityId)!.name : next.assets.find(a => a.id === p.assetId)!.name;
  return p.liabilityId
    ? t([`مش هينفع، لأن سداد «${name}» يوم ${day} هيبقى أكبر من المتبقي.`, `This can’t be saved: the ${day} repayment on “${name}” would be more than what is owed.`])
    : t([`مش هينفع، لأن «${name}» مش هيكفي معاملة يوم ${day}.`, `This can’t be saved: “${name}” would not cover the ${day} transaction.`]);
}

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
