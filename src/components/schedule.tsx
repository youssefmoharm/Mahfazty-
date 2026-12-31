'use client';
import { useState } from 'react';
import { addReminder, deleteReminder, doneReminder, removeDebtPlan, removeLease, saveDebtPlan, saveLease } from '@/app/actions/schedule';
import { formatter, readNumber, type View } from '@/lib/format';
import { CURRENCY, dateText, tr, type Lang } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { REPEATS, payEarly, type DebtPlan, type DebtState, type Lease } from '@/lib/schedule';
import type { Currency } from '@/lib/types';
import { Problem, useAction } from './buttons';
import { Input, Line, Select } from './fields';
import { Bad, useForm } from './savings-forms';
import { Num } from './ui';

const plain = (x: string | undefined, none = '') => (x === undefined ? none : new D(x).isZero() ? '' : new D(x).toFixed());
export function ReminderForm({ lang, today }: { lang: Lang; today: string }) {
  const [id, setId] = useState(() => crypto.randomUUID()), blank = { title: '', onDate: '', every: '0', amount: '' }, { t, router, kit, errors, pending, send, v } = useForm(lang, blank, today);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => addReminder(v, id), () => { setId(crypto.randomUUID()); kit.set('title', ''); router.refresh(); }); }}>
    <div className="fields two"><Input k="title" kit={kit} kind="text" full label={['الميعاد', 'What for']} hint={t(['مثلًا: تجديد رخصة العربية', 'For example: car licence renewal'])} /><Input k="onDate" kit={kit} kind="day" label={['التاريخ', 'Date']} /><Select k="every" kit={kit} label={['بيتكرر', 'Repeats']} options={REPEATS.map(([n, name]) => [String(n), t(name)])} /><Input k="amount" kit={kit} label={['المبلغ (اختياري)', 'Amount (optional)']} hint={t(['بالجنيه', 'In pounds'])} /></div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['ضيفه للتقويم', 'Add to the calendar'])}</button></div></form>;
}
export function ReminderButtons({ id, day, due, lang }: { id: string; day: string; due: boolean; lang: Lang }) {
  const t = tr(lang), a = useAction(lang), [armed, arm] = useState(false);
  return <>{due ? <button type="button" className="btn t" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => doneReminder(id, day))}>{t(['خلص', 'Done'])}</button> : null}<button type="button" className="btn d t" disabled={a.pending} aria-busy={a.pending} onClick={() => (armed ? a.run(() => deleteReminder(id)) : arm(true))}>{armed ? t(['أكّد المسح', 'Confirm']) : t(['امسحه', 'Delete'])}</button><Problem text={a.error} /></>;
}
function Remove({ lang, go }: { lang: Lang; go: Parameters<ReturnType<typeof useAction>['run']>[0] }) {
  const t = tr(lang), a = useAction(lang), [armed, arm] = useState(false);
  return <><button type="button" className="btn d" disabled={a.pending} aria-busy={a.pending} onClick={() => (armed ? a.run(go) : arm(true))}>{armed ? t(['أكّد المسح', 'Confirm deletion']) : t(['امسح المواعيد', 'Delete the schedule'])}</button><Problem text={a.error} /></>;
}
export function DebtPlanForm({ lang, today, debt, currency, plan }: { lang: Lang; today: string; debt: string; currency: Currency; plan?: DebtPlan }) {
  const { t, router, kit, errors, pending, send, v } = useForm(lang, { installment: plain(plan?.installment), rate: plain(plan?.rate), earlyFee: plain(plan?.earlyFee), startsOn: plan?.startsOn ?? '' }, today);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => saveDebtPlan(v, debt), () => router.refresh()); }}>
    <div className="fields two"><Input k="installment" kit={kit} label={['القسط كل شهر', 'Installment each month']} hint={t(CURRENCY[currency])} /><Input k="startsOn" kit={kit} kind="day" label={plan ? ['أول قسط في الجدول', 'First installment here'] : ['ميعاد القسط الجاي', 'Next installment on']} />
      <Input k="rate" kit={kit} label={['الفايدة في السنة % (اختياري)', 'Interest a year, % (optional)']} hint={t(['على المبلغ المتبقي. سيبها فاضية لو الفايدة محسوبة جوه القسط.', 'On what is left. Leave it empty if the installments already include the interest.'])} /><Input k="earlyFee" kit={kit} label={['عمولة السداد المبكر % (اختياري)', 'Early payment fee, % (optional)']} hint={t(['هتلاقيها في عقدك.', 'It is in your contract.'])} /></div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ', 'Save'])}</button>{plan ? <Remove lang={lang} go={() => removeDebtPlan(debt)} /> : null}</div></form>;
}
export function LeaseForm({ lang, today, asset, lease }: { lang: Lang; today: string; asset: string; lease?: Lease }) {
  const { t, router, kit, errors, pending, send, v } = useForm(lang, { rent: plain(lease?.rent), every: String(lease?.every ?? 1), increase: plain(lease?.increase), startsOn: lease?.startsOn ?? '', endsOn: lease?.endsOn ?? '' }, today);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => saveLease(v, asset), () => router.refresh()); }}>
    <div className="fields two"><Input k="rent" kit={kit} label={['الإيجار', 'Rent']} hint={t(['بالجنيه', 'In pounds'])} /><Select k="every" kit={kit} label={['بيتدفع', 'Paid']} options={REPEATS.slice(1).map(([n, name]) => [String(n), t(name)])} /><Input k="startsOn" kit={kit} kind="day" label={['بداية العقد', 'Lease starts']} /><Input k="endsOn" kit={kit} kind="day" label={['نهاية العقد (اختياري)', 'Lease ends (optional)']} /><Input k="increase" kit={kit} label={['الزيادة السنوية % (اختياري)', 'Yearly increase, % (optional)']} /></div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ', 'Save'])}</button>{lease ? <Remove lang={lang} go={() => removeLease(asset)} /> : null}</div></form>;
}
/** The state travels as text, because exact numbers can't cross to the browser as they are. */
export interface PlainState { balance: string; interest: string; rows: { date: string; pay: string; interest: string; principal: string; left: string }[] }
export function EarlyPay({ view, plan, state, currency }: { view: View; plan: DebtPlan; state: PlainState; currency: Currency }) {
  const t = tr(view.lang), f = formatter(view), [more, setMore] = useState(''), [once, setOnce] = useState(''), n = (x: string) => readNumber(x) ?? '0', unit = t(CURRENCY[currency]);
  const s: DebtState = { balance: new D(state.balance), interest: new D(state.interest), late: [], next: null, endsOn: null, rows: state.rows.map(r => ({ date: r.date, pay: new D(r.pay), interest: new D(r.interest), principal: new D(r.principal), left: new D(r.left) })) };
  const some = Number(n(more)) > 0 || Number(n(once)) > 0, r = some ? payEarly(plan, s, n(more), n(once)) : null;
  return <section className="card"><h2>{t(['لو دفعت بدري', 'If you pay early'])}</h2><div className="fields two"><div className="f"><label htmlFor="e-more">{t(['زيادة على القسط كل شهر', 'Extra each month'])}</label><input id="e-more" inputMode="decimal" value={more} maxLength={16} onChange={e => setMore(e.target.value)} /><span className="s">{unit}</span></div><div className="f"><label htmlFor="e-once">{t(['مبلغ مرة واحدة دلوقتي', 'A sum now'])}</label><input id="e-once" inputMode="decimal" value={once} maxLength={16} onChange={e => setOnce(e.target.value)} /><span className="s">{unit}</span></div></div>
    <div className="preview" aria-live="polite">{r ? <dl><Line t={t} k={['هيخلص', 'Ends']}><bdi>{dateText(r.endsOn, view.lang)}</bdi></Line><Line t={t} k={['أقساط أقل', 'Fewer installments']}><Num>{r.months}</Num></Line><Line t={t} k={r.saved.lt(0) ? ['العمولة هتكلّفك زيادة', 'The fee costs you more by'] : ['توفير في الفايدة', 'Interest saved']}><Num>{f.own(r.saved.abs())}</Num> {unit}</Line></dl> : <p className="s">{t(['اكتب مبلغ عشان تشوف الفرق.', 'Enter an amount to see the difference.'])}</p>}</div>
    <p className="s">{new D(plan.rate).isZero() ? t(['مش كاتب فايدة، فالسداد المبكر هيقصّر المدة بس. اسأل البنك لو هيشيل جزء من الفايدة اللي جوه الأقساط.', 'You entered no interest rate, so paying early only shortens the time. Ask the lender whether they take off part of the interest inside the installments.']) : t(['تقدير. اتأكد من البنك قبل ما تدفع.', 'An estimate. Check with the lender before you pay.'])}</p></section>;
}
