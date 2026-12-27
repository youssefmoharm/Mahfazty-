// What deserves the person's attention right now. Facts about their own records, never investment advice.
import { CATEGORY, type Pair } from './i18n';
import { D, isPound, type Totals, type Valued } from './ledger';
import type { Category, Market, MarketSymbol } from './types';

const HOUR = 36e5;
/** How long each source's price counts as current. Hourly sources get six hours; the ones that publish once a day get a day and some slack. */
const LASTS: Record<string, number> = { MetalCharts: 6, 'exchangerate.fun': 6, 'ExchangeRate-API': 27, 'currency-api': 38 };
export const isFresh = (m: { source: string; observedAt: string }, now = Date.now()) => now - Date.parse(m.observedAt) <= (LASTS[m.source] ?? 6) * HOUR;

/** Days after which a typed price, and a valuation of a whole thing, are worth another look. */
export const TYPED_DAYS = 30, VALUED_DAYS = 180;
/** Part of all assets, in percent, above which one kind counts as most of what someone owns. */
export const HEAVY = 60;
export const daysSince = (from: string, today: string) => Math.round((Date.parse(today) - Date.parse(from.slice(0, 10))) / 864e5);

export type Alert = { key: string; tone: 'warning' | 'information'; title: Pair; text: Pair; href: string; action: Pair };

/** The market prices someone's holdings and debts rest on. */
export function followed(totals: Totals, currencies: string[] = []): MarketSymbol[] {
  const used = new Set<string>(currencies);
  for (const { asset: a, position: p } of totals.holdings) {
    if (p.quantity.isZero() || isPound(a)) continue;
    if (a.priceMode === 'market') used.add(a.category === 'cash' ? a.currency : a.category);
    if (a.currency !== 'EGP' && !(a.category === 'cash' && a.priceMode === 'manual')) used.add(a.currency);
  }
  used.delete('EGP');
  return [...used] as MarketSymbol[];
}
export const SYMBOL_NAME: Record<MarketSymbol, Pair> = {
  gold: ['الدهب', 'Gold'], silver: ['الفضة', 'Silver'], USD: ['الدولار', 'US dollar'], EUR: ['اليورو', 'Euro'], GBP: ['الإسترليني', 'Pound sterling'],
  SAR: ['الريال السعودي', 'Saudi riyal'], AED: ['الدرهم الإماراتي', 'UAE dirham'], KWD: ['الدينار الكويتي', 'Kuwaiti dinar'],
};

export function alertsOf(totals: Totals, market: Market, today: string, debts: string[] = [], now = Date.now()): Alert[] {
  const out: Alert[] = [], held = totals.holdings.filter(h => !h.position.quantity.isZero() && !isPound(h.asset)), price = (h: Valued) => `/transactions/new?type=value&asset=${h.asset.id}`;
  for (const h of held) {
    const { id, name, unit } = h.asset, age = h.source === 'entered' && h.pricedOn ? daysSince(h.pricedOn, today) : 0;
    if (h.value === null) out.push({ key: `none-${id}`, tone: 'warning', title: [`«${name}» مالوش سعر`, `“${name}” has no price`], text: ['عشان كده مش محسوب في إجمالي ثروتك.', 'So it is not counted in your total wealth.'], href: price(h), action: ['اكتب سعره', 'Enter its price'] });
    else if (unit === 'own' && age > VALUED_DAYS) out.push({ key: `value-${id}`, tone: 'warning', title: [`«${name}» محتاج تقييم جديد`, `“${name}” needs a new valuation`], text: [`آخر تقييم كتبته من ${age} يوم.`, `You last valued it ${age} days ago.`], href: price(h), action: ['حدّث التقييم', 'Update the valuation'] });
    else if (unit !== 'own' && age > TYPED_DAYS) out.push({ key: `old-${id}`, tone: 'warning', title: [`سعر «${name}» قديم`, `The price of “${name}” is old`], text: [`آخر سعر كتبته من ${age} يوم، والسعر ده مش بيتحدّث لوحده.`, `You last entered it ${age} days ago, and it does not update by itself.`], href: price(h), action: ['حدّث السعر', 'Update the price'] });
    if (h.position.cost === null) out.push({ key: `cost-${id}`, tone: 'information', title: [`سعر شرا «${name}» ناقص`, `What you paid for “${name}” is missing`], text: ['من غيره مش هنعرف كسبان ولا خسران فيه.', 'Without it we can’t tell whether you gained or lost on it.'], href: `/assets/${id}`, action: ['كمّل البيانات', 'Complete it'] });
  }
  const stale = followed(totals, debts).filter(s => market[s] && !isFresh(market[s]!, now));
  if (stale.length) out.push({ key: 'market', tone: 'warning', title: ['أسعار سوق ما اتحدّثتش', 'Some market prices are not current'], text: [`${stale.map(s => SYMBOL_NAME[s][0]).join('، ')}: المصدر ماردش من فترة، فالحساب على آخر سعر وصلنا.`, `${stale.map(s => SYMBOL_NAME[s][1]).join(', ')}: the source has not answered for a while, so totals use the last price we got.`], href: '/markets', action: ['شوف الأسعار', 'See the prices'] });
  const top = heaviest(totals);
  if (top && top.share.gt(HEAVY)) { const n = top.share.toFixed(0); out.push({ key: `heavy-${top.category}`, tone: 'information', title: [`${n}% من أصولك في نوع واحد: ${CATEGORY[top.category][0]}`, `${n}% of your assets are in one kind: ${CATEGORY[top.category][1]}`], text: [`بننبّهك لما نوع واحد يعدّي ${HEAVY}%. دي معلومة عن وضعك، مش نصيحة استثمار.`, `You see this when one kind passes ${HEAVY}%. It describes where you stand and is not investment advice.`], href: '/analytics', action: ['شوف التوزيع', 'See the split'] }); }
  return out;
}
/** The kind of asset holding the largest part. */
export function heaviest(totals: Totals): { category: Category; share: D } | null {
  const top = [...totals.byCategory].sort((a, b) => b[1].cmp(a[1]))[0];
  return top && totals.totalAssets.gt(0) ? { category: top[0], share: top[1].div(totals.totalAssets).times(100) } : null;
}
