import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, Num } from '@/components/ui';
import { Why } from '@/components/why';
import { CURRENCY, dateText } from '@/lib/i18n';
import { D, rateOf } from '@/lib/ledger';
import { debtState } from '@/lib/schedule';
import { whyOwed } from '@/lib/why';
import { openSchedule } from '@/server/schedule';

export const metadata: Metadata = { title: 'الأقساط والديون' };
export default async function Debts() {
  const { schedule, plans, totals, portfolio, balance, market, today, view, f } = await openSchedule(), { t } = f, circles = new Set(plans.circles.map(c => c.liabilityId));
  const list = portfolio.liabilities.filter(l => !circles.has(l.id) && balance(l.id).gt(0)).map(l => { const plan = schedule.debts.find(d => d.liabilityId === l.id); return { l, plan, s: plan ? debtState(plan, portfolio, balance(l.id), today) : null }; });
  const monthly = list.reduce((s, x) => (x.plan ? s.plus(D.min(x.plan.installment, x.s?.rows?.[0]?.pay ?? x.plan.installment).times(rateOf(x.l.currency, market) ?? 0)) : s), new D(0)), last = list.every(x => x.s?.endsOn) ? list.map(x => x.s!.endsOn!).sort().at(-1) : null;
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><div className="hero"><div><h1>{t(['الأقساط والديون', 'Installments and debts'])}</h1>{monthly.gt(0) ? <><div className="big"><Num>{f.whole(monthly)}</Num> <small>{f.unit}</small></div><p className="s">{t(['أقساطك في الشهر', 'Your installments a month'])}{last ? t([`، وآخر قسط ${dateText(last, 'ar')}`, `, the last one on ${dateText(last, 'en')}`]) : ''}</p></> : null}</div><div className="act"><Link className="btn p" href="/transactions/new?type=borrow">{t(['أضف التزام', 'Add a liability'])}</Link></div></div>
    {list.length ? <div className="cards">{list.map(({ l, plan, s }) => <section className="card" key={l.id}><div className="ghead"><h2>{l.name}</h2><Link className="back" href={`/debts/${l.id}`}>{plan ? t(['التفاصيل', 'Details']) : t(['اكتب القسط', 'Add the installment'])}</Link></div>
        <dl><dt>{t(['المتبقي', 'Still owed'])}</dt><dd><Why why={whyOwed({ totals, portfolio, market, f }, l.id)} lang={view.lang}><Num>{f.own(balance(l.id))}</Num></Why> {t(CURRENCY[l.currency])}</dd>{plan && s ? <><dt>{t(['القسط الجاي', 'Next installment'])}</dt><dd>{dateText(s.next!, view.lang)}</dd>{s.endsOn ? <><dt>{t(['هيخلص', 'Ends'])}</dt><dd>{dateText(s.endsOn, view.lang)}</dd></> : null}{s.late.length ? <><dt>{t(['أقساط ما اتسجلتش', 'Not recorded'])}</dt><dd className="n">{s.late.length}</dd></> : null}</> : null}</dl></section>)}</div>
      : <Empty title={t(['مفيش عليك ديون', 'You owe nothing'])} text={t(['لو عليك قرض أو قسط عربية أو شقة، ضيفه واكتب القسط، وهنقولك هيخلص إمتى.', 'If you have a loan, or a car or home on installments, add it with its installment to see when it ends.'])} />}</>;
}
