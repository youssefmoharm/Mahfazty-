import type { Book } from '@/server/book';
import { CURRENCY, momentText, type Pair } from '@/lib/i18n';
import type { MarketPrice } from '@/lib/types';

/** Every price provider, with the link it asks for or deserves. */
const SITES: Record<string, [string, string]> = {
  MetalCharts: ['MetalCharts', 'https://metalcharts.org'], 'ExchangeRate-API': ['Rates By Exchange Rate API', 'https://www.exchangerate-api.com'],
  'exchangerate.fun': ['exchangerate.fun', 'https://github.com/haxqer/FreeExchangeRateApi'], 'currency-api': ['currency-api', 'https://github.com/fawazahmed0/exchange-api'],
};
export const SourceLink = ({ name }: { name: string }) => { const s = SITES[name]; return s ? <a style={{ textDecoration: 'underline' }} href={s[1]} rel="noreferrer" target="_blank"><bdi>{s[0]}</bdi></a> : <bdi>{name}</bdi>; };

/** Where the prices came from, and the moment each one applies to. */
export function Sources({ book }: { book: Book }) {
  const { f: { t }, market, view, noRate, person } = book, rows: [Pair, MarketPrice | undefined][] = [[['العملات', 'Currencies'], market.USD], [['الدهب', 'Gold'], market.gold], [['الفضة', 'Silver'], market.silver]];
  const shown = rows.filter((r): r is [Pair, MarketPrice] => !!r[1]);
  return (
    <p className="s gap">
      {noRate ? <>{t([`مفيش سعر محفوظ لل${CURRENCY[person.profile.base][0]}، فالمبالغ معروضة بالجنيه. `, `There is no stored ${CURRENCY[person.profile.base][1]} rate, so amounts are shown in pounds. `])}</> : null}
      {view.base !== 'EGP' ? <>{t(['المبالغ محوّلة بسعر', 'Converted at'])} <span className="n">{book.f.price(view.rate)}</span> {t(['جنيه. ', 'pounds. '])}</> : null}
      {shown.length ? <>{t(['آخر سعر: ', 'Latest prices: '])}{shown.map(([n, m]) => <span key={n[1]}>{t(n)} <bdi>{momentText(m.observedAt, view.lang)}</bdi> (<SourceLink name={m.source} />). </span>)}{t(['الدهب والفضة سعر عالمي متحوّل للجنيه، والمحلات ممكن تختلف.', 'Gold and silver are world prices in pounds; shops may differ.'])}</> : t(['لسه مفيش أسعار سوق محفوظة.', 'No market prices are stored yet.'])}
    </p>
  );
}
