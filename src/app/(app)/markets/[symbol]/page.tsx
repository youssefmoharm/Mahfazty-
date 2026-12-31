import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Chart, type Point } from '@/components/chart';
import { METALS, Move, priceAt } from '@/components/market';
import { SourceLink } from '@/components/sources';
import { AssetRow, Chip, Num } from '@/components/ui';
import { Why } from '@/components/why';
import { SYMBOL_NAME, isFresh } from '@/lib/alerts';
import { momentText, shiftDay } from '@/lib/i18n';
import type { MarketSymbol } from '@/lib/types';
import { whyPrice } from '@/lib/why';
import { openBook } from '@/server/book';
import { asJob } from '@/server/db';
import { loadBefore, loadDays } from '@/server/store/market';
import { titled } from '@/server/title';

export const generateMetadata = titled(['الأسواق', 'Markets']);

export default async function MarketPage({ params, searchParams }: { params: Promise<{ symbol: string }>; searchParams: Promise<{ k?: string }> }) {
  const { symbol } = await params, { k } = await searchParams, { market, totals, f, view, today } = await openBook(), { t } = f;
  if (!Object.hasOwn(SYMBOL_NAME, symbol) || !market[symbol as MarketSymbol]) notFound();
  const s = symbol as MarketSymbol, m = market[s]!, metal = s === 'gold' || s === 'silver', kind = metal ? METALS.find(x => x[0] === s && x[1] === k) ?? METALS.find(x => x[0] === s)! : null, fineness = kind?.[1], name = kind ? kind[2] : SYMBOL_NAME[s];
  const { before, days } = await asJob(async q => ({ before: await loadBefore(q), days: await loadDays(q, shiftDay(today, -366)) })), unit = t(metal ? ['جنيه للجرام', 'pounds per gram'] : ['جنيه', 'pounds']);
  const point = (date: string, p: string): Point => { const v = priceAt(p, fineness); return { date, value: v.toNumber(), label: v.toNumber().toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }; };
  const points = [...[...days].flatMap(([d, p]) => (d < today && p[s] ? [point(d, p[s]!)] : [])), point(today, m.price)];
  const own = totals.holdings.filter(h => h.position.quantity.gt(0) && (metal ? h.asset.category === s : h.asset.currency === s)), row = (n: string, v: React.ReactNode) => <><dt>{n}</dt><dd>{v}</dd></>;
  return <>
    <Link className="back" href="/markets">{t(['كل الأسواق', 'All markets'])}</Link>
    <div className="hero"><div><h1>{t(name)}</h1><p className="s"><Chip k={isFresh(m) ? 'ok' : 'old'} f={f} /> {t(['سعر ', 'Price at '])}<bdi>{momentText(m.observedAt, view.lang)}</bdi></p><div className="big"><Why why={whyPrice(f, s, m, name, fineness)} lang={view.lang}><Num>{point(today, m.price).label}</Num></Why> <small>{unit}</small></div><p><Move now={m.price} before={before[s]} f={f} fineness={fineness} /></p></div></div>
    {isFresh(m) ? null : <div className="note warn mb"><span>{t(['السعر ده مش جديد. المصدر ماردش من فترة، فسايبين آخر سعر وصلنا.', 'This price is not current. The source has not answered for a while, so the last price we got is kept.'])}</span></div>}
    <div className="cards"><section className="card"><h2>{t(['السعر خلال آخر سنة', 'Price over the past year'])}</h2>{points.length > 1 ? <Chart points={points} today={today} lang={view.lang} hide={false} title={name} gapNote={['المتقطع: أيام مفيش ليها سعر معروف.', 'Dashed: days without a known price.']} /> : <p className="s">{t(['الأسعار القديمة لسه بتتجمع. جرّب بعد شوية.', 'Past prices are still being collected. Try again later.'])}</p>}</section>
      <section className="card"><h2>{t(['التفاصيل', 'Details'])}</h2><dl>{row(t(['آخر سعر', 'Latest price']), <Num>{point(today, m.price).label}</Num>)}{before[s] ? row(t(['السعر قبلها', 'Price before it']), <><Num>{point(today, before[s]!.price).label}</Num><br /><span className="s">{momentText(before[s]!.observedAt, view.lang)}</span></>) : null}{row(t(['المصدر', 'Source']), <SourceLink name={m.source} />)}{points.length > 1 ? row(t(['أسعار الأيام اللي فاتت', 'Past days']), <SourceLink name="currency-api" />) : null}</dl></section>
      <section className="card wide"><h2>{t(['اللي عندك منه', 'What you hold'])}</h2>{own.length ? own.map(h => <AssetRow key={h.asset.id} {...{ h, f, today }} />) : <p className="s">{t(['معندكش حاجة مرتبطة بالسعر ده.', 'Nothing you own depends on this price.'])}</p>}</section></div>
  </>;
}
