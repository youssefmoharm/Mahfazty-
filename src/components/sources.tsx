import type { Book } from '@/server/book';
import { CURRENCY, dateText } from '@/lib/i18n';
/** Where today's prices came from. Both providers ask for a visible link. */
export function Sources({ book }: { book: Book }) {
  const { f: { t }, market, view, noRate, person } = book, link = { textDecoration: 'underline' }, usd = market.USD, gold = market.gold;
  return (
    <p className="s gap">
      {noRate ? <>{t([`مفيش سعر محفوظ لل${CURRENCY[person.profile.base][0]}، فالمبالغ معروضة بالجنيه. `, `There is no stored ${CURRENCY[person.profile.base][1]} rate, so amounts are shown in pounds. `])}</> : null}
      {view.base !== 'EGP' ? <>{t(['المبالغ محوّلة بسعر', 'Converted at'])} <span className="n">{book.f.price(view.rate)}</span> {t(['جنيه. ', 'pounds. '])}</> : null}
      {usd ? <>{t(['العملات من', 'Currency rates by'])} <a style={link} href="https://www.exchangerate-api.com" rel="noreferrer" target="_blank">Exchange Rate API</a>{t(['، ', ', '])}<bdi>{dateText(usd.observedAt, view.lang)}</bdi>. </> : null}
      {gold ? <>{t(['الدهب سعر عالمي من', 'Gold is a world price from'])} <a style={link} href="https://metalcharts.org" rel="noreferrer" target="_blank">MetalCharts</a>{t([' متحوّل للجنيه، وأسعار المحلات ممكن تختلف', ', converted to pounds; shop prices may differ'])}{t(['، ', ', '])}<bdi>{dateText(gold.observedAt, view.lang)}</bdi>.</> : null}
      {!usd && !gold ? t(['لسه مفيش أسعار سوق محفوظة.', 'No market prices are stored yet.']) : null}
    </p>
  );
}
