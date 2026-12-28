import type { Metadata } from 'next';
import Link from 'next/link';
import { LeaseForm } from '@/components/schedule';
import { Empty, Num } from '@/components/ui';
import { dateText } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { propertyState } from '@/lib/property';
import { recordRent } from '@/lib/schedule';
import { openSchedule } from '@/server/schedule';

export const metadata: Metadata = { title: 'إيراد العقارات' };
export default async function Property() {
  const { schedule, portfolio, totals, today, view, f } = await openSchedule(), { t } = f, list = totals.holdings.filter(h => h.asset.category === 'real_estate' && h.position.quantity.gt(0)).map(h => { const lease = schedule.leases.find(l => l.assetId === h.asset.id); return { h, lease, s: propertyState(h, portfolio, lease, today) }; }), net = list.reduce((s, x) => s.plus(x.s.net), new D(0));
  const pc = (x: D) => <Num>{x.lt(0) ? '−' : ''}{f.percent(x.abs())}</Num>;
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><div className="hero"><div><h1>{t(['إيراد العقارات', 'Property income'])}</h1>{list.length ? <><div className="big"><Num>{f.whole(net)}</Num> <small>{f.unit}</small></div><p className="s">{t(['صافي الإيجار بعد مصاريف العقار، في آخر 12 شهر', 'Rent less property costs, over the past 12 months'])}</p></> : null}</div></div>
    {list.length ? <><div className="cards">{list.map(({ h, lease, s }) => { const id = h.asset.id; return <section className="card" key={id}><div className="ghead"><h2><Link href={`/assets/${id}`}>{h.asset.name}</Link></h2><span className="s">{t(['آخر 12 شهر', 'Past 12 months'])}</span></div>
        <dl><dt>{t(['إيجار استلمته', 'Rent received'])}</dt><dd><Num>{f.whole(s.rent)}</Num></dd><dt>{t(['مصاريف العقار', 'Property costs'])}</dt><dd><Num>{f.whole(s.costs)}</Num></dd><dt>{t(['الصافي', 'Net'])}</dt><dd><b><Num>{f.whole(s.net)}</Num></b></dd>
          {s.rent.gt(0) && s.whole && s.onValue ? <><dt>{t(['العائد السنوي من قيمته النهارده', 'Yearly return on today’s value'])}</dt><dd>{pc(s.onValue)}</dd></> : null}{s.rent.gt(0) && s.whole && s.onCost ? <><dt>{t(['العائد السنوي من اللي دفعته فيه', 'Yearly return on what you paid'])}</dt><dd>{pc(s.onCost)}</dd></> : null}
          {s.ahead ? <><dt>{t(['متوقع السنة الجاية من العقد', 'Expected next year, by the lease'])}</dt><dd>{pc(s.ahead)} <span className="s">{t(['تقدير', 'estimate'])}</span></dd></> : null}{s.lease?.next ? <><dt>{t(['الإيجار الجاي', 'Next rent'])}</dt><dd>{dateText(s.lease.next.date, view.lang)}{t(['، ', ', '])}<Num>{f.whole(s.lease.next.amount)}</Num></dd></> : null}</dl>
        {s.rent.gt(0) && !s.whole ? <p className="s">{t(['العائد السنوي الفعلي هيظهر لما يبقى فيه سنة كاملة من الإيجار متسجلة.', 'The real yearly return appears once a whole year of rent is recorded.'])}</p> : null}
        {s.lease?.late.length ? <div className="note warn"><span>{t([`إيجار ${s.lease.late.length} مرة ميعاده جه ولسه ما اتسجلش.`, `Rent was due ${s.lease.late.length} times and is not recorded.`])}</span></div> : null}
        <div className="act gap"><Link className="btn p" href={`${s.lease?.late[0] ? recordRent(id, s.lease.late[0]) : lease && s.lease?.next ? recordRent(id, { ...s.lease.next, date: today }) : `/transactions/new?type=dividend&asset=${id}`}`}>{t(['سجّل إيجار', 'Record rent'])}</Link><Link className="btn" href={`/transactions/new?type=fee&asset=${id}`}>{t(['سجّل مصاريف', 'Record a cost'])}</Link></div>
        <details className="more gap"><summary>{lease ? t(['عدّل عقد الإيجار', 'Edit the lease']) : t(['اكتب عقد الإيجار', 'Add the lease'])}</summary><LeaseForm key={lease ? 'edit' : 'new'} lang={view.lang} today={today} asset={id} lease={lease} /></details></section>; })}</div>
      <p className="s gap">{t(['المصاريف هنا للعقار نفسه، زي الصيانة والضريبة العقارية. زيادة سعر العقار مش محسوبة في العائد، والقيمة النهارده تقديرك أنت.', 'Costs here are the property’s own, such as repairs and property tax. A rise in its price is not part of the return, and today’s value is your own estimate.'])}</p></>
      : <Empty title={t(['لسه مفيش عقارات', 'No property yet'])} text={t(['ضيف شقة أو محل، وسجّل الإيجار والمصاريف، وهتعرف بيكسّبك كام في السنة.', 'Add a flat or a shop, record its rent and costs, and see what it earns you a year.'])}><Link className="btn p" href="/assets/new">{t(['أضف عقار', 'Add a property'])}</Link></Empty>}</>;
}
