import Link from 'next/link';
import { CURRENCY, dateText } from '@/lib/i18n';
import { D, type Valued } from '@/lib/ledger';
import { EVERY_NAME, PAYS_NAME, cashIn, certificateState, circleState, payDay, recordInterest } from '@/lib/savings';
import { whyValue } from '@/lib/why';
import type { Book } from '@/server/book';
import { ClearAsset, Rename } from './buttons';
import { Sources } from './sources';
import { CircleStep, type Account } from './savings-forms';
import { Gain, Num, TxRow, newest } from './ui';
import { Why } from './why';

/** The person's cash accounts in one currency, pounds by default. */
export const accountsIn = (book: Book, currency = 'EGP'): Account[] => book.totals.holdings.filter(h => h.asset.category === 'cash' && h.asset.currency === currency).map(h => ({ id: h.asset.id, name: h.asset.name, currency: h.asset.currency }));

export function SavingsPage({ book, h }: { book: Book; h: Valued }) {
  const { portfolio, plans, totals, f, view, today } = book, { t } = f, { asset: a, position: p } = h;
  const certificate = plans.certificates.find(c => c.assetId === a.id), circle = plans.circles.find(c => c.assetId === a.id);
  const every = portfolio.transactions.filter(x => x.assetId === a.id || (circle && x.liabilityId === circle.liabilityId)), row = (k: string, v: React.ReactNode) => <><dt>{k}</dt><dd>{v}</dd></>;
  const day = (d: string) => dateText(d, view.lang), money = (x: D) => <><Num>{f.own(x)}</Num> {t(CURRENCY[a.currency])}</>;
  const list = newest(every.filter(x => !x.deletedAt));
  const clear = <ClearAsset small lang={view.lang} id={a.id} name={a.name} transactions={every.filter(x => !x.accountId).length} linked={every.filter(x => x.accountId).length} />;
  const head = (big: D, note: React.ReactNode, act: React.ReactNode) => <><Link className="back" href="/assets">{t(['كل الأصول', 'All assets'])}</Link>
    <div className="hero"><div><h1>{a.name}</h1><p className="s">{certificate ? t(['شهادة ادخار', 'Bank certificate']) : t(['جمعية', 'Savings circle'])}</p><div className="big">{h.value?.eq(big) ? <Why why={whyValue({ totals, portfolio, market: book.market, f }, h)} lang={view.lang}><Num>{f.whole(big)}</Num></Why> : <Num>{f.whole(big)}</Num>} <small>{f.unit}</small></div><p className="s">{note}</p><Rename id={a.id} name={a.name} lang={view.lang} /></div><div className="act">{act}{clear}</div></div></>;
  const history = <section className="card"><h2>{t(['المعاملات', 'Transactions'])}</h2>{list.length ? list.map(x => <TxRow key={x.id} x={x} p={portfolio} f={f} totals={totals} />) : <p className="s">{t(['لسه مفيش.', 'None yet.'])}</p>}</section>;

  if (certificate) {
    const s = certificateState(certificate, portfolio, today), coming = s.due.filter(d => d.date > today).slice(0, 4), left = s.due.filter(d => d.date > today).reduce((x, d) => x.plus(d.amount), new D(0)), edit = <Link className="btn" href={`/assets/${a.id}/plan`}>{t(['عدّل الشروط', 'Edit the terms'])}</Link>;
    return <>{head(h.value ?? p.quantity, s.cashed ? t(['صرفتها.', 'Cashed in.']) : s.ended ? t([`خلصت يوم ${day(certificate.endsOn)}.`, `Matured on ${day(certificate.endsOn)}.`]) : t([`هتخلص يوم ${day(certificate.endsOn)}.`, `Matures on ${day(certificate.endsOn)}.`]), <>{s.cashed ? null : <Link className={`btn${s.ended ? ' p' : ''}`} href={cashIn(a.id, s.principal, s.ended ? certificate.endsOn : today)}>{s.ended ? t(['سجّل صرف الشهادة', 'Record cashing it in']) : t(['صرفتها قبل ميعادها', 'I cashed it in early'])}</Link>}{edit}</>)}
      {s.waiting.length ? <section className="card mb"><h2>{t(['عائد ميعاده جه', 'Interest that was due'])}</h2>{s.waiting.map(d => <div className="alert" key={d.date} style={{ '--c': 'var(--information)' } as React.CSSProperties}><div><b>{money(d.amount)}</b><p className="s">{day(d.date)}</p></div><Link className="btn t" href={recordInterest(a.id, d)}>{t(['سجّل إنه نزل', 'Record it'])}</Link></div>)}</section> : null}
      <div className="cards"><section className="card"><h2>{t(['التفاصيل', 'Details'])}</h2><dl>{row(t(['المبلغ', 'Amount']), money(s.cashed ? new D(0) : s.principal))}{row(t(['العائد في السنة', 'Interest a year']), <Num>{certificate.rates.map(r => f.percent(r, 3).replace(/\.?0+%/, '%')).join(' / ')}</Num>)}{row(t(['بينزل', 'Paid']), t(PAYS_NAME[certificate.pays]))}{row(t(['تاريخ الربط', 'Opened on']), day(certificate.startsOn))}{row(t(['بتخلص', 'Matures on']), day(certificate.endsOn))}{row(t(['عائد استلمته', 'Interest received']), <Num>{f.whole(p.income)}</Num>)}{p.realised.isZero() ? null : row(t(['فرق الصرف', 'Difference when cashed in']), <Gain g={p.realised} f={f} />)}</dl>
          <p className="s" style={{ marginTop: 10 }}>{t(['قيمتها في ثروتك هي المبلغ الأصلي. العائد بيتحسب لما تسجل إنه نزل.', 'Your wealth counts the original amount. Interest counts once you record that it arrived.'])}</p></section>
        {s.cashed || !coming.length ? null : <section className="card"><h2>{t(['العائد الجاي', 'Coming interest'])}</h2>{coming.map(d => <div className="item" key={d.date}><b>{day(d.date)}</b><b>{money(d.amount)}</b></div>)}<p className="s" style={{ marginTop: 10 }}>{t(['الباقي كله لحد ما تخلص: ', 'In total until it matures: '])}{money(left)}. {t(['حساب تقريبي، والبنك ممكن يفرق جنيهات.', 'Close estimates; the bank may differ by a few pounds.'])}</p></section>}{history}</div>
      <Sources book={book} /></>;
  }
  if (!circle) return null;
  const s = circleState(circle, portfolio, today), accounts = accountsIn(book), swap = <Link className="btn" href={`/assets/${a.id}/plan`}>{t(['عدّل الدور أو التاريخ', 'Edit turn or date'])}</Link>, dueFirst = s.late > 0 || s.received || s.receivesOn > today;
  const pay = s.next ? <CircleStep key={`p${s.paid}`} kind="pay" main={dueFirst} id={a.id} paid={s.paid} accounts={accounts} lang={view.lang} today={today} /> : null, take = s.received ? null : <CircleStep key="r" kind="receive" main={!dueFirst} id={a.id} paid={s.paid} accounts={accounts} lang={view.lang} today={today} />;
  return <>{head(s.balance, s.done ? t(['الجمعية خلصت.', 'This circle is finished.']) : s.balance.lt(0) ? t(['ده اللي لسه عليك للجمعية.', 'This is what you still owe the circle.']) : t(['دي فلوسك اللي عند الجمعية.', 'This is your money held by the circle.']), <>{dueFirst ? <>{pay}{take}</> : <>{take}{pay}</>}{swap}</>)}
    {s.late ? <div className="note warn mb"><span>{s.late === 1 ? t([`قسط يوم ${day(s.next!)} لسه ما اتسجلش.`, `The ${day(s.next!)} payment is not recorded yet.`]) : t([`${s.late} أقساط ميعادها جه ولسه ما اتسجلوش، أولهم يوم ${day(s.next!)}.`, `${s.late} payments were due and are not recorded yet, starting ${day(s.next!)}.`])}</span></div> : null}
    <div className="cards"><section className="card"><h2>{t(['التفاصيل', 'Details'])}</h2><dl>{row(t(['القسط', 'Each payment']), money(new D(circle.installment)))}{row(t(['بتدفع', 'You pay']), t(EVERY_NAME[circle.every]))}{row(t(['دفعت', 'Paid']), <Num>{s.paid} / {circle.members}</Num>)}{row(t(['هتقبض كله', 'You receive in all']), money(s.sum))}{row(s.received ? t(['دورك كان', 'Your turn was']) : t(['دورك يوم', 'Your turn is']), <>{day(s.receivesOn)} <span className="s">({t(['رقم', 'number'])} {circle.turn})</span></>)}{row(t(['قبضت؟', 'Received?']), s.received ? t(['أيوه', 'Yes']) : t(['لسه', 'Not yet']))}{row(t(['آخر قسط', 'Last payment']), day(payDay(circle, circle.members)))}</dl>
      <p className="s" style={{ marginTop: 10 }}>{t(['اللي دفعته قبل دورك محسوب من أصولك. بعد ما تقبض، الأقساط الباقية بتتحسب من التزاماتك. فالجمعية نفسها لا بتزوّد ثروتك ولا بتنقصها.', 'What you paid before your turn counts among your assets. After it, the payments left count among your liabilities. So the circle itself neither adds to your wealth nor takes from it.'])}</p></section>
      <section className="card"><h2>{t(['المواعيد', 'Schedule'])}</h2><ol className="due">{Array.from({ length: circle.members }, (_, i) => i + 1).map(n => <li key={n} className={n <= s.paid ? 'done' : ''}><span>{day(payDay(circle, n))}{n === circle.turn ? <b> {t(['دورك', 'your turn'])}</b> : null}</span><span className="s">{n <= s.paid ? t(['مدفوع', 'Paid']) : payDay(circle, n) <= today ? t(['ميعاده جه', 'Due']) : ''}</span></li>)}</ol></section>{history}</div>
    <Sources book={book} /></>;
}
