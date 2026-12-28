import type { Metadata } from 'next';
import Link from 'next/link';
import { OwedForm } from '@/components/owned';
import { Num } from '@/components/ui';
import { CURRENCY, dateText } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { openSchedule } from '@/server/schedule';

export const metadata: Metadata = { title: 'فلوس ليك عند حد' };
export default async function OwedPage() {
  const { schedule, portfolio, totals, today, view, f } = await openSchedule(), { t } = f, due = new Map(schedule.owed!.map(o => [o.assetId, o.dueOn])), all = portfolio.assets.filter(a => a.category === 'lent').map(a => ({ a, left: totals.ledger.positions.get(a.id)!.quantity, on: due.get(a.id) ?? null }));
  const open = all.filter(x => x.left.gt(0)).sort((x, y) => (x.on ?? '9999').localeCompare(y.on ?? '9999')), done = all.filter(x => !x.left.gt(0)), sum = totals.byCategory.get('lent') ?? new D(0);
  const accounts = totals.holdings.filter(h => h.asset.category === 'cash').map(h => ({ id: h.asset.id, name: h.asset.name, currency: h.asset.currency }));
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['فلوس ليك عند حد', 'Money owed to you'])}</h1><p className="s mb">{t(['مين خد كام وهيرجّعها إمتى. محسوبة في ثروتك لحد ما ترجع.', 'Who has how much, and when it comes back. It counts in your net worth until then.'])}</p>
    <div className="cols"><div className="stack">
      {open.length ? <section className="card"><div className="ghead"><h2>{t(['لسه عندهم', 'Still out'])}</h2><b><Num>{f.whole(sum)}</Num> <span className="s">{f.unit}</span></b></div>{open.map(({ a, left, on }) => <Link className="item" key={a.id} href={`/owed/${a.id}`}><b>{a.name}</b><b><Num>{f.own(left)}</Num> <span className="s">{t(CURRENCY[a.currency])}</span></b><span className="s">{on ? t([`ترجع ${dateText(on, 'ar')}`, `Due ${dateText(on, 'en')}`]) : t(['من غير ميعاد', 'No date set'])}</span><span className={on && on <= today ? 'late' : 's'}>{on && on <= today ? t(['ميعادها جه', 'Due now']) : null}</span></Link>)}</section>
        : <section className="card"><p className="s">{t(all.length ? ['كل فلوسك رجعتلك.', 'All your money came back.'] : ['لسه ما سجلتش سلفة. ضيف أول واحدة من هنا.', 'You have not recorded any loan yet. Add the first one here.'])}</p></section>}
      {done.length ? <section className="card"><h2>{t(['رجعت كلها', 'Paid back'])}</h2>{done.map(({ a }) => <Link className="item" key={a.id} href={`/owed/${a.id}`}><b>{a.name}</b><span className="s">{t(['خلصت', 'Settled'])}</span></Link>)}</section> : null}
      <p className="s">{t(['عليك أنت فلوس لحد؟ ', 'Do you owe someone? '])}<Link className="link" href="/debts">{t(['الأقساط والديون', 'Installments and debts'])}</Link></p>
    </div><div className="stack"><section className="card" id="new"><h2>{t(['سجّل سلفة', 'Record a loan'])}</h2><OwedForm lang={view.lang} today={today} accounts={accounts} /></section></div></div></>;
}
