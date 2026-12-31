// Prices, what a change in one would do, and what inflation took.
import { SYMBOL_NAME } from '../../alerts';
import { CATEGORY } from '../../i18n';
import { D, calculate, type Valued } from '../../ledger';
import { alertName, pounds, priceNow } from '../../price-alerts';
import type { Answerer } from '../scope';

export const price: Answerer = c => {
  const { market, t, ask } = c;
  const s = ask.symbol ?? (ask.kind === 'silver' ? 'silver' : 'gold'), kinds = s === 'gold' ? (ask.karat ? [{ 24: '1000', 22: '916.667', 21: '875', 18: '750' }[ask.karat]!] : ['875', '1000', '750']) : s === 'silver' ? ['999', '925'] : [null];
  const list = kinds.flatMap(k => { const p = priceNow({ symbol: s, fineness: k }, market); return p ? [[t(alertName({ symbol: s, fineness: k })), pounds(p)] as [string, string]] : []; });
  if (!list.length) return { title: t(SYMBOL_NAME[s]), rows: [], note: t(['مفيش سعر محفوظ ليه.', 'No price is stored for it.']), href: '/markets' };
  return { title: `${list[0]![0]}${s === 'gold' || s === 'silver' ? t(['، الجرام', ', per gram']) : ''}`, big: `${list[0]![1]} ${t(['جنيه', 'pounds'])}`, rows: list.slice(1), note: s === 'gold' || s === 'silver' ? t(['سعر عالمي متحوّل للجنيه، والمحلات ممكن تختلف.', 'A world price in pounds; shops may differ.']) : undefined, href: `/markets/${s}` };
};
export const whatIf: Answerer = c => {
  const { f, totals, market, portfolio, t, unit, held, tone, sum, ask } = c;
  const what = ask.symbol ?? (ask.kind === 'gold' || ask.kind === 'silver' ? ask.kind : null), pct = ask.percent ?? 10, k = new D(100).plus(pct).div(100), sign = `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`;
  const fixed = (h: Valued) => (what ? 0 : ask.kind && h.asset.category === ask.kind ? 1 : 0);
  const after = what ? (market[what] ? calculate(portfolio, { ...market, [what]: { ...market[what]!, price: new D(market[what]!.price).times(k).toFixed(6) } }).netWorth : null) : ask.kind ? totals.netWorth.plus(sum(held.filter(fixed)).times(pct).div(100)) : null, name = what ? t(SYMBOL_NAME[what]) : ask.kind ? t(CATEGORY[ask.kind]) : '';
  if (!after) return { title: t(['لو السعر اتغير', 'If a price moves']), rows: [], note: t(['قول أنهي سعر وبكام في المية، زي: لو الدهب زاد 10%.', 'Say which price and by how much, such as: if gold rises 10%.']), href: '/analytics' };
  const d = after.minus(totals.netWorth); return { title: t([`لو ${name} ${sign}`, `If ${name.toLowerCase()} moves ${sign}`]), big: f.signed(d) + unit, tone: tone(d), rows: [[t(['صافي ثروتك هيبقى', 'Net worth would be']), f.whole(after)]], note: t(['حساب افتراضي على اللي معاك دلوقتي، مش توقّع. الأصول اللي سعرها بإيدك مش بتتغير.', 'A calculation on what you hold now, not a forecast. Assets you price yourself stay as they are.']), href: '/analytics' };
};
export const inflation: Answerer = c => {
  const { f, t, unit, tone } = c;
  const x = c.real, title = t(['العائد الحقيقي بعد التضخم', 'Real return after inflation']), href = '/inflation', r = x?.r;
  if (!x || !r?.total) return { title, rows: [], note: t(['محتاجين أصل مكتوب تكلفته وتاريخ شراه عشان نحسب.', 'This needs an asset with a cost and a purchase date.']), href };
  return { title, big: f.signed(r.total.real) + unit, tone: tone(r.total.real), rows: [[t(['المكسب من غير التضخم', 'Gain before inflation']), f.signed(r.total.nominal)], [t(['فلوسك بأسعار النهارده', 'Your money at today’s prices']), f.whole(r.total.needed)], ...(r.total.gold ? [[t(['لو كنت حطيتهم دهب', 'Had it been in gold']), f.whole(r.total.gold)] as [string, string]] : []), ...(r.total.usd ? [[t(['لو كنت حطيتهم دولار', 'Had it been in dollars']), f.whole(r.total.usd)] as [string, string]] : []), ...(r.melted && r.year ? [[t([`اللي ضاع من قوة نقدك بالجنيه في سنة (التضخم ${f.percent(r.year)})`, `Lost buying power of your pounds in a year (inflation ${f.percent(r.year)})`]), f.whole(r.melted)] as [string, string]] : [])], note: t([`التضخم محسوب لحد ${x.until}.`, `Inflation is counted up to ${x.until}.`]), href };
};
