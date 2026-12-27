import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FollowMarket, Rename } from '@/components/buttons';
import { Sources } from '@/components/sources';
import { Chip, Gain, Num, TxRow, categoryName, newest, statusOf } from '@/components/ui';
import { CURRENCY, FORM, dateText, priceName, purityName, type Pair } from '@/lib/i18n';
import { D, isPound } from '@/lib/ledger';
import { openBook } from '@/server/book';

export default async function AssetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, book = await openBook(), { portfolio, market, totals, f, view, today } = book, { t } = f, h = totals.holdings.find(x => x.asset.id === id);
  if (!h) notFound();
  const { asset: a, position: p } = h, pound = isPound(a), status = statusOf(h, today), row = (k: Pair, v: React.ReactNode) => (v ? <><dt>{t(k)}</dt><dd>{v}</dd></> : null);
  const symbol = a.category === 'cash' ? (a.currency as 'USD') : a.category === 'gold' || a.category === 'silver' ? a.category : null, avg = p.cost && p.quantity.gt(0) && a.unit !== 'own' ? p.cost.div(p.quantity) : null, purity = purityName(a);
  const list = newest(portfolio.transactions.filter(x => !x.deletedAt && [x.assetId, x.accountId, x.toAssetId].includes(a.id)));
  const priced = h.price && h.rate ? (a.category === 'cash' ? h.rate : h.price) : null, foreign = a.category !== 'cash' && a.currency !== 'EGP';
  return <>
    <Link className="back" href="/assets">{t(['كل الأصول', 'All assets'])}</Link>
    <div className="hero"><div><h1>{a.name}</h1><p className="s">{categoryName(h, f)} {pound ? null : <Chip k={status} f={f} />} {h.pricedOn ? t(['بسعر يوم ', 'priced ']) + dateText(h.pricedOn, view.lang) : ''}</p>
      <div className="big"><Num>{h.value ? f.whole(h.value) : '—'}</Num> <small>{f.unit}</small></div>{h.value === null ? <p className="s">{t(['مالوش سعر، فمش محسوب في ثروتك.', 'It has no price, so it is not counted in your wealth.'])}</p> : pound ? null : <p><Gain g={h.gain} of={p.cost} f={f} /> {h.gain?.isZero() === false ? t(['على اللي لسه معاك', 'on what you still hold']) : ''}</p>}<Rename id={a.id} name={a.name} lang={view.lang} /></div>
      <div className="act"><Link className="btn p" href={`/transactions/new?asset=${a.id}&type=${a.category === 'cash' ? 'deposit' : 'buy'}`}>{t(['سجّل معاملة', 'Record a transaction'])}</Link>{pound ? null : <Link className="btn" href={`/transactions/new?type=value&asset=${a.id}`}>{t(['حدّث السعر', 'Update price'])}</Link>}{!pound && a.priceMode === 'manual' && symbol && market[symbol] ? <FollowMarket id={a.id} lang={view.lang} /> : null}</div></div>
    <div className="cards"><section className="card"><h2>{t(['التفاصيل', 'Details'])}</h2><dl>
      {row(pound ? ['الرصيد', 'Balance'] : ['الكمية', 'Quantity'], <><Num>{f.quantity(a, p.quantity)}</Num> {f.unitName(a)}</>)}
      {pound || !priced ? null : row(priceName(a), <><Num>{f.price(priced)}</Num> {t(CURRENCY[a.category === 'cash' ? 'EGP' : a.currency])}</>)}
      {foreign && h.rate ? row(['سعر الصرف بالجنيه', 'Rate in pounds'], <Num>{f.price(h.rate)}</Num>) : null}
      {pound ? null : p.cost === null ? row(['إجمالي التكلفة', 'Total cost'], t(['مش مكتوبة', 'Not entered'])) : <>{avg ? row(['متوسط التكلفة بالجنيه', 'Average cost, in pounds'], <Num>{f.price(avg.toDecimalPlaces(2))}</Num>) : null}{row(['إجمالي التكلفة', 'Total cost'], <><Num>{f.whole(p.cost)}</Num> {f.unit}</>)}</>}
      {p.realised.isZero() ? null : row(['مكسب أو خسارة من البيع', 'Gain or loss from sales'], <Gain g={p.realised} f={f} />)}
      {p.income.isZero() ? null : row(['أرباح وفوايد استلمتها', 'Income received'], <Num>{f.whole(p.income)}</Num>)}
      {p.fees.isZero() ? null : row(['مصاريف', 'Fees'], <Num>{f.whole(p.fees)}</Num>)}
      {row(['العيار', 'Purity'], purity && t(purity))}{row(['الشكل', 'Form'], a.form && t(FORM[a.form]!))}{row(['المكان', 'Location'], a.location)}{row(['تاريخ الشراء', 'Purchase date'], a.acquiredOn && dateText(a.acquiredOn, view.lang))}
      {row(['المصدر', 'Source'], pound ? t(['من معاملاتك', 'From your transactions']) : h.source === 'market' ? h.sourceName : h.source === 'entered' ? t(a.unit === 'own' ? ['تقييمك أنت', 'Your own valuation'] : ['سعر كتبته أنت', 'A price you entered']) : t(['مفيش', 'None']))}
      {h.value && totals.totalAssets.gt(0) ? row(['نسبته من أصولك', 'Share of your assets'], <Num>{f.percent(h.value.div(totals.totalAssets).times(100))}</Num>) : null}</dl>
      {!pound && h.value && priced ? <div className="calc"><span className="s">{t(['إزاي حسبناها، بالجنيه', 'How we worked it out, in pounds'])}</span><br /><b className="n">{f.quantity(a, p.quantity)} × {f.price(priced)}{foreign ? ` × ${f.price(h.rate!)}` : ''} = {view.hide ? '••••' : new D(h.value).toNumber().toLocaleString('en-US')}</b></div> : null}
      {a.unit === 'own' ? <div className="note"><span>{t(['القيمة دي تقدير، وسعر البيع الفعلي ممكن يختلف.', 'This value is an estimate. The real sale price may differ.'])}</span></div> : null}
      {a.form === 'jewellery' ? <div className="note"><span>{t(['المصنعية مش محسوبة، لأنها غالبًا مش بترجع عند البيع.', 'Making charges are left out, because you usually don’t get them back when you sell.'])}</span></div> : null}
      {h.source === 'market' && a.category === 'gold' ? <div className="note"><span>{t(['تقدير من السعر العالمي. تقدر تكتب سعر المحل من «حدّث السعر».', 'Estimated from the world price. Use “Update price” to enter a shop price.'])}</span></div> : null}</section>
      <section className="card"><h2>{t(['المعاملات', 'Transactions'])}</h2>{list.map(x => <TxRow key={x.id} x={x} p={portfolio} f={f} totals={totals} />)}</section></div>
    <Sources book={book} />
  </>;
}
