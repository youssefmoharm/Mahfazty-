import type { Metadata } from 'next';
import Link from 'next/link';
import { ClearAssets } from '@/components/buttons';
import { Sources } from '@/components/sources';
import { Allocation, AssetRow, Dot, Empty, Gain, Num } from '@/components/ui';
import { CATEGORY, CURRENCY, dateText } from '@/lib/i18n';
import { circleState } from '@/lib/savings';
import { D, rateOf, value } from '@/lib/ledger';
import { CATEGORIES } from '@/lib/types';
import { openBook } from '@/server/book';

export const metadata: Metadata = { title: 'الأصول' };

export default async function Assets({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const book = await openBook(), { portfolio, plans, totals, f, view, today, market } = book, { t } = f, q = await searchParams, one = (k: string) => (typeof q[k] === 'string' ? q[k] : '');
  // A circle stays listed until its last payment, even while the person owes it and holds nothing in it.
  const going = plans.circles.filter(c => !circleState(c, portfolio, today).done).map(c => c.assetId), every = [...totals.holdings, ...portfolio.assets.filter(a => going.includes(a.id) && !totals.holdings.some(h => h.asset.id === a.id)).map(a => value(a, totals.ledger.positions.get(a.id)!, market))];
  const held = every.filter(h => h.position.quantity.gt(0) || h.asset.category === 'cash' || going.includes(h.asset.id)), sold = totals.holdings.filter(h => !held.includes(h));
  const present = CATEGORIES.filter(k => held.some(h => h.asset.category === k)), type = present.find(k => k === one('type')), sort = one('sort') === 'gain' ? 'gain' : 'value', word = one('q').trim().toLowerCase();
  const by = sort === 'gain' ? (a: (typeof held)[0], b: (typeof held)[0]) => (b.gain ?? new D(-1e15)).cmp(a.gain ?? new D(-1e15)) : (a: (typeof held)[0], b: (typeof held)[0]) => (b.value ?? new D(0)).cmp(a.value ?? new D(0));
  const found = held.filter(h => (!type || h.asset.category === type) && h.asset.name.toLowerCase().includes(word)).sort(by);
  const href = (k?: string) => `/assets?${new URLSearchParams({ ...(k ? { type: k } : {}), ...(word ? { q: one('q') } : {}), ...(sort === 'gain' ? { sort } : {}) })}`;
  const debts = portfolio.liabilities.map(l => ({ l, d: totals.ledger.debts.get(l.id)! })).filter(x => x.d.count), circles = new Set(book.plans.circles.map(c => c.liabilityId));
  return <>
    {portfolio.assets.length ? <div className="act topright"><ClearAssets small lang={view.lang} assets={portfolio.assets.length} transactions={portfolio.transactions.filter(x => !x.liabilityId).length} days={book.snapshots.length} debts={portfolio.liabilities.length} /></div> : null}
    <div className="hero"><div><h1>{t(['الأصول', 'Assets'])}</h1><p className="s">{t(['كل اللي تملكه، قبل خصم الالتزامات.', 'Everything you own, before liabilities.'])}</p><div className="big"><Num>{f.whole(totals.totalAssets)}</Num> <small>{f.unit}</small></div></div><div className="act"><Link className="btn p" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link></div></div>
    {totals.totalAssets.gt(0) ? <Allocation totals={totals} /> : null}
    {held.length ? <form className="filters" style={{ maxWidth: 'none' }}><div className="seg" role="group" aria-label={t(['النوع', 'Type'])}>{[undefined, ...present].map(k => <Link key={k ?? 'all'} className="btn t" style={{ borderRadius: 99, ...(k === type ? { background: 'var(--primary)', color: 'var(--on-primary)' } : {}) }} aria-current={k === type ? 'true' : undefined} href={href(k)}>{k ? t(CATEGORY[k]) : t(['الكل', 'All'])}</Link>)}</div>
      {type ? <input type="hidden" name="type" value={type} /> : null}<input type="search" name="q" defaultValue={one('q')} placeholder={t(['دوّر على أصل', 'Find an asset'])} aria-label={t(['دوّر على أصل', 'Find an asset'])} /><select name="sort" defaultValue={sort} aria-label={t(['الترتيب', 'Sort'])}><option value="value">{t(['الأعلى قيمة', 'Highest value'])}</option><option value="gain">{t(['الأعلى مكسب', 'Highest gain'])}</option></select><button className="btn">{t(['اعرض', 'Show'])}</button></form> : null}
    {!held.length ? <Empty title={t(['لسه مفيش أصول', 'No assets yet'])} text={t(['أول أصل تضيفه هيظهر هنا.', 'The first asset you add appears here.'])}><Link className="btn p" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link></Empty>
      : !found.length ? <Empty title={t(['مفيش أصل مطابق', 'No asset matches'])} text={t(['جرّب كلمة تانية أو اختار الكل.', 'Try another word, or choose All.'])} />
      : sort === 'gain' ? <section className="card">{found.map(h => <AssetRow key={h.asset.id} {...{ h, f, today }} />)}</section>
      : <div className="cards" style={{ margin: 0 }}>{CATEGORIES.filter(k => found.some(h => h.asset.category === k)).map(k => { const list = found.filter(h => h.asset.category === k); return <section className="card" key={k}><div className="ghead"><Dot c={k} /><h2>{t(CATEGORY[k])}</h2><b className="n">{f.whole(list.reduce((s, h) => s.plus(h.value ?? 0), new D(0)))}</b></div>{list.map(h => <AssetRow key={h.asset.id} {...{ h, f, today }} />)}</section>; })}</div>}
    {sold.length ? <section className="card gap"><h2>{t(['بعتها أو خلصت', 'Sold or finished'])}</h2>{sold.map(h => <Link className="item" key={h.asset.id} href={`/assets/${h.asset.id}`}><b>{h.asset.name}</b><span className="s"><Gain g={h.position.realised} f={f} /></span></Link>)}</section> : null}
    <section className="card gap" id="liabilities"><div className="ghead"><h2>{t(['الالتزامات', 'Liabilities'])}</h2><b className="n">{f.whole(totals.totalLiabilities.neg())}</b></div>
      {debts.map(({ l, d }) => { const rate = rateOf(l.currency, market); return <div className="item" key={l.id}><b>{circles.has(l.id) ? l.name : <Link href={`/debts/${l.id}`}>{l.name}</Link>}</b><b className="n">{rate ? f.whole(d.balance.times(rate).neg()) : '—'}</b><span className="s">{d.lastPaid ? t(['آخر سداد ', 'Last repaid ']) + dateText(d.lastPaid, view.lang) : t(['لسه مفيش سداد', 'No repayments yet'])}{l.currency !== 'EGP' ? <> · <Num>{f.own(d.balance)}</Num> {t(CURRENCY[l.currency])}</> : null}</span></div>; })}
      {debts.length ? null : <p className="s">{t(['مفيش التزامات.', 'No liabilities.'])}</p>}
      <div className="note"><span>{t(['صافي ثروتك', 'Net worth'])}: <Num>{f.whole(totals.totalAssets)} − {f.whole(totals.totalLiabilities)} = <b>{f.whole(totals.netWorth)}</b></Num> {f.unit}</span></div>
      <div className="act" style={{ marginTop: 14 }}><Link className="btn" href="/transactions/new?type=borrow">{t(['أضف التزام', 'Add a liability'])}</Link>{debts.some(x => x.d.balance.gt(0)) ? <><Link className="btn" href="/transactions/new?type=repay">{t(['سجّل سداد', 'Record a repayment'])}</Link><Link className="btn" href="/debts">{t(['الأقساط والمواعيد', 'Installments and dates'])}</Link></> : null}</div></section>
    <Sources book={book} />
  </>;
}
