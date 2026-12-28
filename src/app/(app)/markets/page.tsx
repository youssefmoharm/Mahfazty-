import type { Metadata } from 'next';
import Link from 'next/link';
import { METALS, MarketRow, goldClosed } from '@/components/market';
import { SourceLink } from '@/components/sources';
import { Chip, Num, statusOf } from '@/components/ui';
import { SYMBOL_NAME } from '@/lib/alerts';
import { CURRENCY, dateText } from '@/lib/i18n';
import { CURRENCIES, type MarketSymbol } from '@/lib/types';
import { openBook } from '@/server/book';
import { asJob } from '@/server/db';
import { loadBefore } from '@/server/records';

export const metadata: Metadata = { title: 'الأسواق' };

export default async function Markets() {
  const book = await openBook(), { market, totals, f, view, today } = book, { t } = f, before = await asJob(loadBefore);
  const typed = totals.holdings.filter(h => h.source === 'entered' && h.position.quantity.gt(0)), metals = METALS.filter(([s]) => market[s]), money = CURRENCIES.filter((c): c is Exclude<typeof c, 'EGP'> => c !== 'EGP' && !!market[c]);
  const from = (list: MarketSymbol[]) => [...new Set(list.map(s => market[s]!.source))].map((n, i) => <span key={n}>{i ? t(['، ', ', ']) : ''}<SourceLink name={n} /></span>);
  // Says what really happens: without the hourly currency source, only the daily one is left.
  const hourly = market.USD?.source === 'exchangerate.fun';
  return <>
    <div className="hero"><div><h1>{t(['الأسواق', 'Markets'])}</h1><p className="s">{hourly ? t(['الأسعار بالجنيه، وبتتحدّث لوحدها كل ساعة تقريبًا. الفضة بتتحدّث مرة في اليوم.', 'Prices in pounds, updated by themselves about every hour. Silver updates once a day.']) : t(['الأسعار بالجنيه وبتتحدّث لوحدها: الدهب كل ساعة تقريبًا، والعملات والفضة مرة في اليوم.', 'Prices in pounds that update by themselves: gold about every hour, currencies and silver once a day.'])} {t(['التغيير مقارنة بحوالي يوم قبلها.', 'Changes compare with about a day earlier.'])}</p></div></div>
    <div className="cards">
      <section className="card"><h2>{t(['الدهب والفضة، سعر الجرام', 'Gold and silver, per gram'])}</h2>{metals.length ? metals.map(([s, fineness, name]) => <MarketRow key={fineness} symbol={s} name={name} fineness={fineness} m={market[s]!} before={before[s]} f={f} />) : <p className="s">{t(['لسه مفيش أسعار محفوظة.', 'No prices are stored yet.'])}</p>}
        {market.gold && goldClosed() ? <div className="note"><span>{t(['سوق الدهب العالمي مقفول لحد بليل يوم الحد، فالسعر ده آخر سعر قبل القفل.', 'The world gold market is closed until Sunday night, so this is the last price before it closed.'])}</span></div> : null}
        {metals.length ? <p className="s" style={{ marginTop: 10 }}>{t(['سعر عالمي متحوّل للجنيه، من غير مصنعية، والمحلات ممكن تختلف. المصدر: ', 'World prices in pounds, without making charges; shops may differ. Source: '])}{from(metals.map(m => m[0]))}</p> : null}</section>
      <section className="card"><h2>{t(['العملات', 'Currencies'])}</h2>{money.length ? money.map(c => <MarketRow key={c} symbol={c} name={SYMBOL_NAME[c]} m={market[c]!} before={before[c]} f={f} />) : <p className="s">{t(['لسه مفيش أسعار محفوظة.', 'No prices are stored yet.'])}</p>}
        {money.length ? <p className="s" style={{ marginTop: 10 }}>{t(['سعر وسطي، والبنوك والصرافات ممكن تختلف. المصدر: ', 'Mid-market rates; banks and exchange offices may differ. Source: '])}{from(money)}</p> : null}</section>
      <section className="card wide"><div className="ghead"><h2>{t(['أسعار بتكتبها بنفسك', 'Prices you enter yourself'])}</h2>{typed.length ? <Link className="back" href="/prices">{t(['حدّثها كلها', 'Update them all'])}</Link> : null}</div><p className="s">{t(['الأسهم والصناديق المصرية مالهاش لسه مصدر مجاني مسموح نعرض أسعاره، والعقارات والأصول التانية مالهاش سعر سوق. دي مش بتتحدّث لوحدها.', 'There is no free source yet that allows showing Egyptian share and fund prices, and property and other assets have no market price. These do not update by themselves.'])}</p>
        {typed.map(h => <Link className="item" key={h.asset.id} href={`/transactions/new?type=value&asset=${h.asset.id}`}><b>{h.asset.name}</b><b><Num>{f.view.hide && h.asset.unit === 'own' ? '••••' : f.price((h.asset.category === 'cash' ? h.rate : h.price)!)}</Num> {t(CURRENCY[h.asset.category === 'cash' ? 'EGP' : h.asset.currency])}</b><span className="s">{t(['آخر سعر كتبته: ', 'You last entered it: '])}{dateText(h.pricedOn!, view.lang)}</span><span><Chip k={statusOf(h, today)} f={f} /></span></Link>)}</section>
    </div>
  </>;
}
