import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ClearAsset, FollowMarket, Rename } from '@/components/buttons';
import { Photos } from '@/components/photos';
import { ProfitChart } from '@/components/profit';
import { SavingsPage } from '@/components/savings';
import { Sources } from '@/components/sources';
import { Chip, Gain, Num, TxRow, categoryName, newest, statusOf } from '@/components/ui';
import { Why } from '@/components/why';
import { CURRENCY, FORM, cairoDay, dateText, momentText, priceName, purityName, type Pair } from '@/lib/i18n';
import { D, gramThen, isPound, purchase, value } from '@/lib/ledger';
import { FIRST_DAY } from '@/lib/types';
import { whyGain, whyValue } from '@/lib/why';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { photosOf } from '@/server/store/photos';
import { openHistory } from '@/server/history';
import { titled } from '@/server/title';

export const generateMetadata = titled(['الأصل', 'Asset']);
export default async function AssetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, book = await openBook(), { portfolio, market, totals, f, view, today } = book, { t } = f, asset = portfolio.assets.find(x => x.id === id);
  if (asset?.category === 'lent') redirect(`/owed/${id}`);
  // A circle nobody has paid into yet has no transactions, so it is not among the holdings.
  const h = totals.holdings.find(x => x.asset.id === id) ?? (asset?.category === 'savings' ? value(asset, totals.ledger.positions.get(id)!, market) : undefined);
  if (!h) notFound();
  if (h.asset.category === 'savings') return <SavingsPage book={book} h={h} />;
  const facts = { totals, portfolio, market, f }, { asset: a, position: p } = h, pound = isPound(a), status = statusOf(h, today), row = (k: Pair, v: React.ReactNode) => (v ? <><dt>{t(k)}</dt><dd>{v}</dd></> : null);
  const symbol = a.category === 'cash' ? (a.currency as 'USD') : a.category === 'gold' || a.category === 'silver' ? a.category : null, avg = p.cost && p.quantity.gt(0) && a.unit !== 'own' ? p.cost.div(p.quantity) : null, purity = purityName(a);
  const past = await openHistory(), photos = a.category === 'cash' ? null : (await asPerson(book.person.id, q => photosOf(q, a.id))).map(r => ({ id: r.id, date: dateText(cairoDay(r.at), view.lang) }));
  // Clearing takes the asset's own transactions with it. Transfers, and money it lent to other records, belong to both sides and stay.
  const every = portfolio.transactions.filter(x => [x.assetId, x.accountId, x.toAssetId].includes(a.id)), own = (x: (typeof every)[0]) => x.assetId === a.id && x.type !== 'transfer' && (!x.accountId || x.accountId === a.id);
  const list = newest(portfolio.transactions.filter(x => !x.deletedAt && [x.assetId, x.accountId, x.toAssetId].includes(a.id)));
  const open = portfolio.transactions.find(x => x.type === 'open' && !x.deletedAt && x.assetId === a.id), metal = a.unit === 'gram', b = open && metal ? purchase(open) : null, then = open && gramThen(open);
  // The split only explains the whole gain while the holding is still exactly what was bought.
  const same = !!b && !!h.value && open!.quantity !== null && p.quantity.eq(open!.quantity) && !!p.cost?.eq(b.paid);
  const guess = (yes: boolean) => (yes ? <> <span className="s">{t(['تقدير', 'estimate'])}</span></> : null);
  const priced = h.price && h.rate ? (a.category === 'cash' ? h.rate : h.price) : null, foreign = a.category !== 'cash' && a.currency !== 'EGP';
  return <>
    <Link className="back" href="/assets">{t(['كل الأصول', 'All assets'])}</Link>
    <div className="hero"><div><h1>{a.name}</h1><p className="s">{categoryName(h, f)} {pound ? null : <Chip k={status} f={f} />} {h.pricedOn ? t(['بسعر يوم ', 'priced ']) + (h.source === 'market' ? momentText(h.pricedOn, view.lang) : dateText(h.pricedOn, view.lang)) : ''}</p>
      <div className="big"><Why why={whyValue(facts, h)} lang={view.lang}><Num>{h.value ? f.whole(h.value) : '—'}</Num></Why> <small>{f.unit}</small></div>{h.value === null ? <p className="s">{t(['مالوش سعر، فمش محسوب في ثروتك.', 'It has no price, so it is not counted in your wealth.'])}</p> : pound ? null : <p>{h.gain ? <Why why={whyGain(facts, h)} lang={view.lang}><Gain g={h.gain} of={p.cost} f={f} /></Why> : <Gain g={h.gain} of={p.cost} f={f} />} {h.gain?.isZero() === false ? t(['على اللي لسه معاك', 'on what you still hold']) : ''}</p>}<Rename id={a.id} name={a.name} lang={view.lang} /></div>
      <div className="act"><Link className="btn p" href={`/transactions/new?asset=${a.id}&type=${a.category === 'cash' ? 'deposit' : 'buy'}`}>{t(['سجّل معاملة', 'Record a transaction'])}</Link>{metal && p.quantity.gt(0) ? <Link className="btn" href={`/assets/${a.id}/sell`}>{t(['لو بعته؟', 'If you sold it?'])}</Link> : null}{a.category === 'real_estate' ? <Link className="btn" href="/property">{t(['الإيجار والعائد', 'Rent and return'])}</Link> : null}{a.category === 'other' ? <Link className="btn" href="/cars">{t(['مواعيد العربية', 'Car dates'])}</Link> : null}{pound ? null : <Link className="btn" href={`/transactions/new?type=value&asset=${a.id}`}>{t(['حدّث السعر', 'Update price'])}</Link>}{!pound && a.priceMode === 'manual' && symbol && market[symbol] ? <FollowMarket id={a.id} lang={view.lang} /> : null}<ClearAsset small lang={view.lang} id={a.id} name={a.name} transactions={every.filter(own).length} linked={every.filter(x => !own(x)).length} /></div></div>
    {!pound && p.cost === null && open ? <div className="note warn mb"><span>{t(['سعر الشرا ناقص، فمش هنقدر نقولك كسبان ولا خسران.', 'The purchase price is missing, so we can’t tell whether you gained or lost.'])} <Link href={`/transactions/${open.id}/edit`} style={{ textDecoration: 'underline' }}>{t(['اكتب سعر الشرا', 'Enter what you paid'])}</Link></span></div> : null}
    <div className="cols"><div className="stack">
      {pound || p.cost === null ? null : <section className="card"><h2>{t(['مكسبك وخسارتك مع الوقت', 'Gain and loss over time'])}</h2><ProfitChart book={book} days={past.days} list={past.assets.get(a.id) ?? []} asset={a.id} title={[`مكسبك أو خسارتك في ${a.name}`, `Gain or loss on ${a.name}`]} /><p className="s">{a.priceMode === 'manual' ? t(['الأصل ده سعره بإيدك ومش بيتحدّث لوحده، فالرسم بيتحرك في الأيام اللي كتبت فيها سعر.', 'You price this asset yourself, so the chart moves on the days you entered a price.']) : t(['من يوم ما اشتريته، بسعر السوق في كل يوم ناقص كل اللي دفعته. اللي بعته واللي استلمته محسوبين.', 'Since the day you bought it, at each day’s market price minus all you paid. Sales and income count.'])}{a.priceMode === 'market' && a.acquiredOn && a.acquiredOn < FIRST_DAY ? ` ${t([`أسعار الأيام القديمة متاحة عندنا من ${dateText(FIRST_DAY, view.lang)}.`, `Past prices are available from ${dateText(FIRST_DAY, view.lang)}.`])}` : ''}</p></section>}
      {b && open ? <section className="card"><h2>{t(open.gift ? ['يوم ما جالك', 'When you got it'] : ['كسبان ولا خسران؟', 'Up or down?'])}</h2><dl>
        {then ? row(['سعر الجرام يومها', 'Price per gram that day'], <><Num>{f.price(then.price)}</Num>{guess(then.looked)}</>) : null}
        {b.metal && !open.gift ? row(['قيمة المعدن يومها', 'Metal value that day'], <><Num>{f.whole(b.metal)}</Num>{guess(open.making === null && !!open.daySource)}</>) : null}
        {b.making ? row(['المصنعية', 'Making charge'], <><Num>{f.whole(b.making)}</Num>{guess(b.worked && !!open.daySource)}</>) : null}
        {row(open.gift ? ['قيمته يومها', 'What it was worth'] : ['دفعت كله', 'You paid in all'], <Num>{f.whole(b.paid)}</Num>)}
        {same ? <>{row(['قيمته دلوقتي', 'Worth now'], <Num>{f.whole(h.value!)}</Num>)}{b.metal && !open.gift && !b.short ? row(['فرق سعر المعدن', 'Change in the metal'], <Gain g={h.value!.minus(b.metal)} of={b.metal} f={f} />) : null}{row(['النتيجة', 'Result'], <Gain g={h.gain} of={p.cost} f={f} />)}</> : null}</dl>
        {b.short ? <div className="note warn"><span>{t(['اللي دفعته أقل من سعر المعدن يومها، فالمصنعية مش محسوبة. راجع العيار والوزن والتاريخ.', 'You paid less than the metal was worth that day, so the making charge is not worked out. Check the purity, weight and date.'])}</span></div> : null}
        <p className="s mt-s">{then?.looked ? t([`سعر اليوم ده من ${open.daySource}، سعر عالمي متحوّل للجنيه، والمحلات ممكن تختلف. `, `That day’s price is from ${open.daySource}: a world price in pounds, and shops may differ. `]) : ''}<Link href={`/transactions/${open.id}/edit`} style={{ textDecoration: 'underline' }}>{t(['عدّل بيانات الشرا', 'Edit the purchase'])}</Link></p></section> : null}
      <section className="card"><h2>{t(['المعاملات', 'Transactions'])}</h2>{list.map(x => <TxRow key={x.id} x={x} p={portfolio} f={f} totals={totals} />)}</section>
    </div><div className="stack">
      <section className="card"><h2>{t(['التفاصيل', 'Details'])}</h2><dl>
      {row(pound ? ['الرصيد', 'Balance'] : ['الكمية', 'Quantity'], <><Num>{f.quantity(a, p.quantity)}</Num> {f.unitName(a)}</>)}
      {pound || !priced ? null : row(priceName(a), <><Num>{f.price(priced)}</Num> {t(CURRENCY[a.category === 'cash' ? 'EGP' : a.currency])}</>)}
      {foreign && h.rate ? row(['سعر الصرف بالجنيه', 'Rate in pounds'], <Num>{f.price(h.rate)}</Num>) : null}
      {pound ? null : p.cost === null ? row(['إجمالي التكلفة', 'Total cost'], t(['مش مكتوبة', 'Not entered'])) : <>{avg ? row(['متوسط التكلفة بالجنيه', 'Average cost, in pounds'], <Num>{f.price(avg.toDecimalPlaces(2))}</Num>) : null}{row(['إجمالي التكلفة', 'Total cost'], <><Num>{f.whole(p.cost)}</Num> {f.unit}</>)}</>}
      {p.realised.isZero() ? null : row(['مكسب أو خسارة من البيع', 'Gain or loss from sales'], <Gain g={p.realised} f={f} />)}
      {p.income.isZero() ? null : row(['أرباح وفوايد استلمتها', 'Income received'], <Num>{f.whole(p.income)}</Num>)}
      {p.fees.isZero() ? null : row(['مصاريف', 'Fees'], <Num>{f.whole(p.fees)}</Num>)}
      {row(['العيار', 'Purity'], purity && t(purity))}{row(['الشكل', 'Form'], a.form && t(FORM[a.form]!))}{row(['المكان', 'Location'], a.location)}{row(open?.gift ? ['جالك يوم', 'Received on'] : ['تاريخ الشراء', 'Purchase date'], a.acquiredOn && dateText(a.acquiredOn, view.lang))}
      {row(['المصدر', 'Source'], pound ? t(['من معاملاتك', 'From your transactions']) : h.source === 'market' ? h.sourceName : h.source === 'entered' ? t(a.unit === 'own' ? ['تقييمك أنت', 'Your own valuation'] : ['سعر كتبته أنت', 'A price you entered']) : t(['مفيش', 'None']))}
      {h.value && totals.totalAssets.gt(0) ? row(['نسبته من أصولك', 'Share of your assets'], <Num>{f.percent(h.value.div(totals.totalAssets).times(100))}</Num>) : null}</dl>
      {!pound && h.value && priced ? <div className="calc"><span className="s">{t(['إزاي حسبناها، بالجنيه', 'How we worked it out, in pounds'])}</span><br /><b className="n">{f.quantity(a, p.quantity)} × {f.price(priced)}{foreign ? ` × ${f.price(h.rate!)}` : ''} = {view.hide ? '••••' : new D(h.value).toNumber().toLocaleString('en-US')}</b></div> : null}
      {a.unit === 'own' ? <div className="note"><span>{t(['القيمة دي تقدير، وسعر البيع الفعلي ممكن يختلف.', 'This value is an estimate. The real sale price may differ.'])}</span></div> : null}
      {metal ? <div className="note"><span>{t(['القيمة دلوقتي من غير المصنعية، لأنها غالبًا مش بترجع عند البيع.', 'Today’s value leaves out the making charge, because you usually don’t get it back when you sell.'])}</span></div> : null}
      {h.source === 'market' && a.category === 'gold' ? <div className="note"><span>{t(['تقدير من السعر العالمي. تقدر تكتب سعر المحل من «حدّث السعر».', 'Estimated from the world price. Use “Update price” to enter a shop price.'])}</span></div> : null}</section>
      {photos ? <Photos lang={view.lang} asset={a.id} name={a.name} list={photos} /> : null}
    </div></div>
    <Sources book={book} />
  </>;
}
