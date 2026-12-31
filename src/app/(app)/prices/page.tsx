import Link from 'next/link';
import { PricesForm, type PriceRow } from '@/components/prices-form';
import { Empty } from '@/components/ui';
import { TYPED_DAYS, VALUED_DAYS, daysSince } from '@/lib/alerts';
import { CATEGORY, CURRENCY, priceName } from '@/lib/i18n';
import { isPound, type Valued } from '@/lib/ledger';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['حدّث أسعارك', 'Update your prices']);
const ORDER = ['stocks', 'funds', 'gold', 'silver', 'cash', 'other', 'real_estate'];
export default async function Prices() {
  const { totals, view, today, f } = await openBook(), { t } = f;
  const mine = totals.holdings.filter(h => h.position.quantity.gt(0) && !isPound(h.asset) && (h.source === 'entered' || (h.value === null && h.asset.priceMode === 'manual'))).sort((a, b) => ORDER.indexOf(a.asset.category) - ORDER.indexOf(b.asset.category));
  const row = (h: Valued): PriceRow => {
    const a = h.asset, days = h.pricedOn ? daysSince(h.pricedOn, today) : null, price = a.category === 'cash' ? h.rate : h.price;
    return { id: a.id, name: a.name, unit: `${t(CATEGORY[a.category])}${t(['، ', ', '])}${t(priceName(a))}${a.category === 'cash' ? '' : ` (${t(CURRENCY[a.currency])})`}`, last: !price ? '—' : view.hide && a.unit === 'own' ? '••••' : f.price(price), old: days !== null && days > (a.unit === 'own' ? VALUED_DAYS : TYPED_DAYS),
      age: days === null ? t(['من غير سعر', 'no price']) : days <= 0 ? t(['النهارده', 'today']) : days === 1 ? t(['إمبارح', 'yesterday']) : t([`من ${days} يوم`, `${days} days ago`]) };
  };
  const site = (href: string, name: string) => <a className="link" href={href} target="_blank" rel="noreferrer">{name}</a>;
  return <><Link className="back" href="/markets">{t(['الأسواق', 'Markets'])}</Link><h1>{t(['حدّث أسعارك', 'Update your prices'])}</h1><p className="s mb">{t(['كل اللي سعره بإيدك في صفحة واحدة: اكتب الجديد واحفظ مرة واحدة.', 'Everything you price yourself on one page: type the new prices and save once.'])}</p>
    {mine.length ? <div className="cols"><section className="card"><PricesForm rows={mine.map(row)} lang={view.lang} /></section>
      <section className="card"><h2>{t(['تجيب السعر منين؟', 'Where to find the price'])}</h2><p>{t(['الأسهم: ', 'Shares: '])}{site('https://www.egx.com.eg', t(['البورصة المصرية', 'the Egyptian Exchange']))}{t(['، أو تطبيق شركة التداول بتاعتك.', ', or your broker’s app.'])}</p><p className="gap">{t(['الصناديق: ', 'Funds: '])}{site('https://eima.org.eg', t(['الجمعية المصرية لإدارة الاستثمار', 'the Egyptian Investment Management Association']))}{t(['، أو البنك أو الشركة اللي اشتريت منها الوثايق.', ', or the bank or company you bought the units from.'])}</p>
        <p className="s gap">{t(['مش بنجيبها لوحدنا، لأن مالقيناش مصدر مجاني مضمون ومسموح لنا نعرض أسعاره.', 'We do not fetch these for you, because we found no free source that is both reliable and allows us to show its prices.'])}</p></section></div>
      : <Empty art="tea" title={t(['مفيش أسعار محتاجة تكتبها', 'No prices to enter'])} text={t(['الدهب والعملات بيتحدّثوا لوحدهم. لو ضفت سهم أو صندوق أو عقار، هتلاقيه هنا.', 'Gold and currencies update by themselves. A share, fund or property you add shows up here.'])} />}</>;
}
