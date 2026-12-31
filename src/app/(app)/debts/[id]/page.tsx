import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DebtPlanForm, EarlyPay } from '@/components/schedule';
import { Num, TxRow, newest } from '@/components/ui';
import { Why } from '@/components/why';
import { CURRENCY, dateText } from '@/lib/i18n';
import { debtState, recordDebt } from '@/lib/schedule';
import { whyOwed } from '@/lib/why';
import { openSchedule } from '@/server/schedule';
import { titled } from '@/server/title';

export const generateMetadata = titled(['الأقساط والديون', 'Installments and debts']);
export default async function Debt({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { schedule, plans, portfolio, totals, market, balance, today, view, f } = await openSchedule(), { t } = f, l = portfolio.liabilities.find(x => x.id === id), circle = plans.circles.find(c => c.liabilityId === id);
  if (!l || circle) notFound();
  const plan = schedule.debts.find(d => d.liabilityId === id), owed = balance(id), s = plan ? debtState(plan, portfolio, owed, today) : null, unit = t(CURRENCY[l.currency]), rows = s?.rows ?? [], paid = newest(portfolio.transactions.filter(x => !x.deletedAt && x.liabilityId === id));
  return <><Link className="back" href="/debts">{t(['كل الديون', 'All debts'])}</Link><div className="hero"><div><h1>{l.name}</h1><div className="big"><Why why={whyOwed({ totals, portfolio, market, f }, id)} lang={view.lang}><Num>{f.own(owed)}</Num></Why> <small>{unit}</small></div><p className="s">{owed.gt(0) ? t(['المتبقي عليك', 'Still owed']) : t(['خلص، مبروك', 'Paid off'])}</p></div>{owed.gt(0) ? <div className="act"><Link className="btn p" href={rows[0] ? recordDebt(id, rows[0]) : `/transactions/new?type=repay&debt=${id}`}>{t(['سجّل قسط', 'Record an installment'])}</Link></div> : null}</div>
    <div className="cards">
      {plan && s && owed.gt(0) ? <section className="card"><h2>{t(['المواعيد', 'Schedule'])}</h2>{s.rows ? <dl><dt>{t(['القسط الجاي', 'Next installment'])}</dt><dd>{dateText(s.next!, view.lang)}</dd><dt>{t(['أقساط فاضلة', 'Installments left'])}</dt><dd className="n">{rows.length}</dd><dt>{t(['آخر قسط', 'Last installment'])}</dt><dd>{dateText(s.endsOn!, view.lang)}</dd>{s.interest.gt(0) ? <><dt>{t(['فايدة فاضلة، تقدير', 'Interest left, estimate'])}</dt><dd><Num>{f.own(s.interest)}</Num> {unit}</dd></> : null}</dl> : <div className="note warn"><span>{t(['القسط ده مش بيغطي الفايدة، فالدين مش هيخلص. راجع القسط والفايدة.', 'This installment does not cover the interest, so the debt never ends. Check both.'])}</span></div>}
        {s.late.length ? <div className="note warn"><span>{t([`أقساط ميعادها جه ولسه ما اتسجلتش: ${s.late.length}. لو دفعتها سجّلها.`, `Installments due and not recorded: ${s.late.length}. Record them if you paid.`])}</span></div> : null}
        {rows.length ? <details className="more"><summary>{t(['كل الأقساط الجاية', 'All coming installments'])}</summary><ul className="due">{rows.map((r, i) => <li key={i}><span>{dateText(r.date, view.lang)}{r.interest.gt(0) ? <span className="s"> · {t(['منها فايدة ', 'interest '])}<Num>{f.own(r.interest)}</Num></span> : null}</span><Num>{f.own(r.pay)}</Num></li>)}</ul></details> : null}</section> : null}
      {plan && s && rows.length ? <EarlyPay view={view} plan={plan} currency={l.currency} state={{ balance: owed.toFixed(), interest: s.interest.toFixed(), rows: rows.map(r => ({ date: r.date, pay: r.pay.toFixed(), interest: r.interest.toFixed(), principal: r.principal.toFixed(), left: r.left.toFixed() })) }} /> : null}
      {owed.gt(0) || plan ? <section className="card"><h2>{plan ? t(['القسط والفايدة', 'Installment and interest']) : t(['اكتب القسط', 'Add the installment'])}</h2><DebtPlanForm key={plan ? 'edit' : 'new'} lang={view.lang} today={today} debt={id} currency={l.currency} plan={plan} /></section> : null}
      <section className="card"><h2>{t(['المعاملات', 'Transactions'])}</h2>{paid.map(x => <TxRow key={x.id} x={x} p={portfolio} f={f} totals={totals} />)}</section></div></>;
}
