// The explanation behind each figure: the sum it came from, the prices used, who published them and when. No screen code here.
import { SYMBOL_NAME } from './alerts';
import type { Fmt } from './format';
import { CATEGORY, CURRENCY, dateText, momentText, type Pair } from './i18n';
import { D, isPound, rateOf, type Change, type Totals, type Valued } from './ledger';
import { isSaved, type Market, type MarketPrice, type MarketSymbol, type Portfolio, type Snapshot } from './types';

export interface Why {
  title: string;
  /** The rule, in a sentence. */
  text: string;
  /** Each line of the sum; the last one is the result. */
  sum: [string, string][];
  prices: { name: string; price: string; source: string; when: string }[];
  notes: string[];
}
export interface Facts { totals: Totals; portfolio: Portfolio; market: Market; f: Fmt }

const METAL = (s: MarketSymbol) => s === 'gold' || s === 'silver';
const quote = (s: MarketSymbol, m: MarketPrice, f: Fmt) => ({
  name: METAL(s) ? f.t([`${SYMBOL_NAME[s][0]}، الجرام النقي`, `${SYMBOL_NAME[s][1]}, a pure gram`]) : f.t(SYMBOL_NAME[s]),
  price: `${f.price(new D(m.price).toDecimalPlaces(4))} ${f.t(['جنيه', 'EGP'])}`, source: m.source, when: momentText(m.observedAt, f.view.lang),
});
/** Amounts shown in another currency rest on its rate too. */
const shownIn = ({ market, f }: Facts): MarketSymbol[] => (f.view.base !== 'EGP' && market[f.view.base] ? [f.view.base] : []);
function pricesOf(x: Facts, holdings: Valued[], debts = false): Pick<Why, 'prices' | 'notes'> {
  const { market, f, portfolio, totals } = x, { t } = f, live = holdings.filter(h => !h.position.quantity.isZero()), symbols = new Set<MarketSymbol>();
  for (const h of live) {
    if (h.source === 'market') symbols.add((METAL(h.asset.category as MarketSymbol) ? h.asset.category : h.asset.currency) as MarketSymbol);
    else if (h.source === 'entered' && h.asset.category !== 'cash' && h.asset.currency !== 'EGP') symbols.add(h.asset.currency);
  }
  if (debts) for (const l of portfolio.liabilities) if (l.currency !== 'EGP' && !totals.ledger.debts.get(l.id)!.balance.isZero()) symbols.add(l.currency);
  for (const s of shownIn(x)) symbols.add(s);
  const typed = live.filter(h => h.source === 'entered').map(h => h.pricedOn!).sort(), notes: string[] = [];
  if (typed.length) notes.push(t(typed.length === 1 ? [`فيه أصل واحد بسعر كتبته أنت يوم ${dateText(typed[0]!, 'ar')}.`, `One asset uses a price you entered on ${dateText(typed[0]!, 'en')}.`] : [`فيه ${typed.length === 2 ? 'أصلين' : typed.length < 11 ? `${typed.length} أصول` : `${typed.length} أصل`} بأسعار كتبتها أنت، أقدمها يوم ${dateText(typed[0]!, 'ar')}.`, `${typed.length} assets use prices you entered, the oldest on ${dateText(typed[0]!, 'en')}.`]));
  return { prices: [...symbols].filter(s => market[s]).map(s => quote(s, market[s]!, f)), notes };
}
const leftOut = ({ totals, f }: Facts) => totals.missing.length ? [f.t([`مش محسوب لأن مالوش سعر: ${totals.missing.map(m => m.name).join('، ')}.`, `Left out because it has no price: ${totals.missing.map(m => m.name).join(', ')}.`])] : [];

export function whyWorth(x: Facts): Why {
  const { totals, f } = x, { t } = f, p = pricesOf(x, totals.holdings, true);
  return { title: t(['صافي ثروتك', 'Net worth']), text: t(['كل اللي تملكه، ناقص كل اللي عليك.', 'Everything you own, minus everything you owe.']),
    sum: [[t(['إجمالي أصولك', 'Total assets']), f.whole(totals.totalAssets)], [t(['ناقص التزاماتك', 'Minus liabilities']), f.whole(totals.totalLiabilities.neg())], [t(['صافي ثروتك', 'Net worth']), f.whole(totals.netWorth)]], prices: p.prices, notes: [...p.notes, ...leftOut(x)] };
}
export function whyAssets(x: Facts): Why {
  const { totals, f } = x, { t } = f, p = pricesOf(x, totals.holdings);
  return { title: t(['إجمالي أصولك', 'Total assets']), text: t(['كل أصل، كميته في سعره دلوقتي، ومجموعهم كلهم.', 'Each asset’s quantity times its price now, all added up.']),
    sum: [...[...totals.byCategory].filter(([, v]) => v.gt(0)).sort((a, b) => b[1].cmp(a[1])).map(([k, v]): [string, string] => [t(CATEGORY[k]), f.whole(v)]), [t(['الإجمالي', 'Total']), f.whole(totals.totalAssets)]], prices: p.prices, notes: [...p.notes, ...leftOut(x)] };
}
export function whyDebts(x: Facts): Why {
  const { totals, portfolio, market, f } = x, { t } = f, p = pricesOf(x, [], true);
  const owed = portfolio.liabilities.flatMap((l): [string, string][] => { const b = totals.ledger.debts.get(l.id)!.balance, r = rateOf(l.currency, market); return b.isZero() || !r ? [] : [[l.name, f.whole(b.times(r))]]; });
  return { title: t(['إجمالي التزاماتك', 'Total liabilities']), text: t(['المتبقي عليك في كل التزام: اللي استلفته ناقص اللي سددته من أصله.', 'What is left on each liability: what you borrowed minus what you repaid of it.']), sum: [...owed, [t(['الإجمالي', 'Total']), f.whole(totals.totalLiabilities)]], ...p };
}
export function whyChange(x: Facts, name: Pair, c: Change, s: Snapshot): Why {
  const { totals, f } = x, { t } = f, p = pricesOf(x, totals.holdings, true), day = (l: 'ar' | 'en') => dateText(s.date, l);
  return { title: t([`التغيير ${name[0]}`, `Change: ${name[1].toLowerCase()}`]), text: t([`صافي ثروتك دلوقتي ناقص اللي اتسجل يوم ${day('ar')}. الفلوس اللي أضفتها أو سحبتها مش مكسب، فبنفصلها.`, `Your net worth now minus the one recorded on ${day('en')}. Money you added or took out is not a gain, so it is kept apart.`]),
    sum: [[t(['دلوقتي', 'Now']), f.whole(totals.netWorth)], [t([`يوم ${day('ar')}`, `On ${day('en')}`]), f.whole(s.netWorth)], [t(['منها فلوس أضفتها أو سحبتها', 'Of the change, money you added or took out']), f.signed(c.added)], [t(['ومنها السوق والأرباح والمصاريف', 'And the market, income and costs']), f.signed(c.rest)], [t(['التغيير', 'Change']), f.signed(c.total)]], ...p };
}
export function whyHeld(x: Facts): Why {
  const { totals, f } = x, { t } = f, counted = totals.holdings.filter(h => h.gain), p = pricesOf(x, counted);
  return { title: t(['مكسبك على اللي لسه معاك', 'Gain on what you still hold']), text: t(['قيمة الأصول دلوقتي ناقص اللي دفعته فيها. بنحسب بس اللي نعرف سعره وتكلفته.', 'What the assets are worth now, minus what you paid for them. Only assets with both a price and a cost count.']),
    sum: [[t(['قيمتها دلوقتي', 'Worth now']), f.whole(totals.knownCost.plus(totals.unrealised))], [t(['ناقص اللي دفعته', 'Minus what you paid']), f.whole(totals.knownCost.neg())], [t(['الفرق', 'Difference']), f.signed(totals.unrealised)]], ...p };
}
export function whySold(x: Facts): Why {
  const { totals, portfolio, f } = x, { t } = f, names = totals.holdings.filter(h => !h.position.realised.isZero());
  return { title: t(['مكسبك من اللي بعته', 'Gain from sales']), text: t(['اللي استلمته من كل بيعة، ناقص متوسط تكلفة اللي بعته.', 'What each sale brought in, minus the average cost of what you sold.']), sum: [...names.map((h): [string, string] => [h.asset.name, f.signed(h.position.realised)]), [t(['الإجمالي', 'Total']), f.signed(totals.realised)]],
    prices: shownIn(x).map(s => quote(s, x.market[s]!, f)), notes: portfolio.transactions.some(y => y.type === 'sell' && !y.deletedAt && !totals.ledger.saleGains.has(y.id)) ? [t(['فيه بيع لأصل تكلفته مش مكتوبة، فمش داخل هنا.', 'A sale of an asset without a cost is not part of this.'])] : [] };
}
export function whyIncome(x: Facts): Why {
  const { totals, f } = x, { t } = f;
  return { title: t(['أرباح وفوايد استلمتها', 'Income received']), text: t(['مجموع التوزيعات والفوايد والإيجارات اللي سجلتها، بسعر يوم كل واحدة.', 'All the dividends, interest and rent you recorded, each at its own day’s rate.']), sum: [...totals.holdings.filter(h => !h.position.income.isZero()).map((h): [string, string] => [h.asset.name, f.whole(h.position.income)]), [t(['الإجمالي', 'Total']), f.whole(totals.income)]], prices: shownIn(x).map(s => quote(s, x.market[s]!, f)), notes: [] };
}

/** The price of one holding, in the words of its own kind. */
export function whyValue(x: Facts, h: Valued): Why {
  const { f, market } = x, { t } = f, { asset: a, position: p } = h, pound = isPound(a), saved = isSaved(a), cash = a.category === 'cash', whole = a.unit === 'own', sum: [string, string][] = [], coin = t(CURRENCY[a.currency]), base = pricesOf(x, [h]);
  sum.push([t(pound || saved || cash ? ['الرصيد', 'Balance'] : whole ? ['نصيبك', 'Your share'] : ['الكمية', 'Quantity']), `${f.quantity(a, p.quantity)}${whole ? '' : ` ${f.unitName(a)}`}`]);
  if (h.value !== null && !pound) {
    if (a.unit === 'gram' && h.source === 'market') sum.push([t(['نسبة النقاء', 'Purity']), `${new D(a.fineness ?? 1000).toFixed()} / 1000`]);
    if (!cash && !saved && h.price) sum.push([t(whole ? ['القيمة الكاملة', 'Full value'] : ['سعر الواحد', 'Price of one']), whole && f.view.hide ? f.whole(h.price) : `${f.price(h.price)} ${coin}`]);
    if (a.currency !== 'EGP' && h.rate) sum.push([t(['سعر الصرف', 'Exchange rate']), f.price(h.rate)]);
  }
  sum.push([t(['القيمة', 'Value']), h.value ? `${f.whole(h.value)} ${f.unit}` : '—']);
  return { title: a.name, sum, prices: base.prices,
    text: t(pound ? ['مجموع اللي دخل الحساب ناقص اللي خرج منه، من معاملاتك.', 'What came into the account minus what went out, from your transactions.']
      : h.value === null ? ['مفيش سعر للأصل ده، فمش محسوب في ثروتك.', 'This asset has no price, so it is not counted in your wealth.']
      : a.unit === 'gram' ? h.source === 'market' ? ['الوزن في سعر الجرام النقي في نسبة النقاء. من غير المصنعية.', 'Weight, times the price of a pure gram, times the purity. The making charge is left out.'] : ['الوزن في سعر الجرام اللي كتبته. من غير المصنعية.', 'Weight times the price per gram you entered. The making charge is left out.']
      : cash || saved ? a.currency === 'EGP' ? ['الفلوس اللي حطيتها، من غير عائد لسه ما اتسجلش.', 'The money you put in, without interest that is not recorded yet.'] : ['الرصيد في سعر العملة بالجنيه.', 'The balance times the currency’s rate in pounds.']
      : whole ? ['القيمة الكاملة في نصيبك منها.', 'The full value times your share of it.'] : a.currency === 'EGP' ? ['الكمية في سعر الواحد.', 'Quantity times the price of one.'] : ['الكمية في سعر الواحد في سعر العملة بالجنيه.', 'Quantity, times the price of one, times the currency’s rate in pounds.']),
    notes: [...(h.source === 'entered' && h.pricedOn ? [t([`السعر كتبته أنت يوم ${dateText(h.pricedOn, 'ar')}.`, `You entered this price on ${dateText(h.pricedOn, 'en')}.`])] : []), ...(h.source === 'market' && a.unit === 'gram' && market[a.category as 'gold'] ? [t(['سعر عالمي متحوّل للجنيه، والمحلات ممكن تختلف.', 'A world price in pounds; shops may differ.'])] : [])] };
}
export function whyGain(x: Facts, h: Valued): Why {
  const { f } = x, { t } = f, base = whyValue(x, h);
  return { ...base, title: t([`مكسبك في ${h.asset.name}`, `Gain on ${h.asset.name}`]), text: t(['قيمته دلوقتي ناقص اللي دفعته في اللي لسه معاك.', 'What it is worth now, minus what you paid for the part you still hold.']),
    sum: [[t(['قيمته دلوقتي', 'Worth now']), h.value ? f.whole(h.value) : '—'], [t(['ناقص اللي دفعته', 'Minus what you paid']), h.position.cost ? f.whole(h.position.cost.neg()) : '—'], [t(['الفرق', 'Difference']), h.gain ? f.signed(h.gain) : '—']] };
}
/** A market price as it is shown: pounds for one gram at a purity, or for one unit of a currency. */
export function whyPrice(f: Fmt, s: MarketSymbol, m: MarketPrice, name: Pair, fineness?: string): Why {
  const { t } = f, one = quote(s, m, f), two = (x: D) => x.toDecimalPlaces(2).toNumber().toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return { title: t(name), prices: [one], notes: METAL(s) ? [t(['سعر عالمي متحوّل للجنيه من غير مصنعية، والمحلات ممكن تختلف.', 'A world price in pounds, without making charges; shops may differ.'])] : [t(['سعر وسطي بين الشرا والبيع، والبنوك ممكن تختلف.', 'A rate midway between buying and selling; banks may differ.'])],
    text: METAL(s) ? t(['سعر الجرام النقي في نسبة النقاء.', 'The price of a pure gram times the purity.']) : t(['سعر العملة زي ما المصدر نشره.', 'The rate as its source published it.']),
    sum: METAL(s) ? [[t(['الجرام النقي', 'A pure gram']), two(new D(m.price))], [t(['نسبة النقاء', 'Purity']), `${fineness ?? 1000} / 1000`], [t(['السعر', 'Price']), two(new D(m.price).times(fineness ?? 1000).div(1000))]] : [[t(['السعر', 'Price']), two(new D(m.price))]] };
}
/** Everything one asset has brought since it was bought, sold parts and income included. */
export function whyEver(x: Facts, h: Valued, total: D): Why {
  const { f } = x, { t } = f, p = h.position, line = (n: Pair, v: D | null): [string, string][] => (v && !v.isZero() ? [[t(n), f.signed(v)]] : []);
  return { ...whyValue(x, h), title: t([`أداء ${h.asset.name}`, `How ${h.asset.name} did`]), text: t(['مكسب اللي لسه معاك، ومعاه اللي كسبته من البيع والأرباح، ناقص المصاريف.', 'The gain on what you still hold, plus gains from sales and income, minus costs.']),
    sum: [...line(['على اللي لسه معاك', 'On what you still hold'], h.gain), ...line(['من اللي بعته', 'From sales'], p.realised), ...line(['أرباح وفوايد', 'Income'], p.income), ...line(['مصاريف', 'Costs'], p.fees.neg()), [t(['الإجمالي', 'Total']), f.signed(total)]] };
}
/** Any figure that is one sum of others already on the page. */
export function whySum(x: Facts, title: Pair, text: Pair, sum: [Pair, string][]): Why {
  const { t } = x.f;
  return { title: t(title), text: t(text), sum: sum.map(([k, v]) => [t(k), v]), ...pricesOf(x, x.totals.holdings) };
}
export function whyOwed(x: Facts, id: string): Why {
  const { totals, portfolio, market, f } = x, { t } = f, l = portfolio.liabilities.find(y => y.id === id)!, all = portfolio.transactions.filter(y => y.liabilityId === id && !y.deletedAt), sum = (type: string) => all.filter(y => y.type === type).reduce((s, y) => s.plus(y.amount!), new D(0)), paid = sum('repay'), coin = t(CURRENCY[l.currency]);
  return { title: l.name, text: t(['اللي استلفته ناقص اللي سددته من أصل المبلغ. الفوايد مش بتقلّل المتبقي.', 'What you borrowed minus what you repaid of it. Interest does not lower what is left.']), sum: [[t(['اللي استلفته', 'Borrowed']), `${f.own(sum('borrow'))} ${coin}`], [t([`ناقص اللي سددته (${all.filter(y => y.type === 'repay').length})`, `Minus repaid (${all.filter(y => y.type === 'repay').length})`]), `${f.own(paid.neg())} ${coin}`], [t(['المتبقي', 'Still owed']), `${f.own(totals.ledger.debts.get(id)!.balance)} ${coin}`]],
    prices: l.currency !== 'EGP' && market[l.currency] ? [quote(l.currency, market[l.currency]!, f)] : [], notes: [] };
}
