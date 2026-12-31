'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { changeCertificate, changeCircle, moveCircle, saveCertificate, saveCircle } from '@/app/actions/savings';
import type { Errors, Values } from '@/lib/entry';
import { formatter, readNumber, type View } from '@/lib/format';
import { CURRENCY, dateText, tr, type Lang } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { EVERY, EVERY_NAME, PAYS, PAYS_NAME, addMonths, payDay, payouts, type Certificate, type Circle } from '@/lib/savings';
import { CURRENCIES, type Currency } from '@/lib/types';
import type { Result } from '@/server/change';
import { Input, Line, Pick, Select, focusError, type FieldKit } from './fields';
import { Num } from './ui';

export interface Account { id: string; name: string; currency: Currency }
export function useForm(lang: Lang, start: Values, today: string) {
  const t = tr(lang), router = useRouter(), [v, setV] = useState(start), [errors, setErrors] = useState<Errors>({}), [pending, go] = useTransition();
  const kit: FieldKit = { v, errors, t, today, set: (k, x) => { setV({ ...v, [k]: x, ...(k === 'currency' ? { accountId: '' } : {}) }); setErrors({ ...errors, [k]: '', form: '' }); } };
  const send = (work: () => Promise<Result>, then: (id: string) => void) => go(async () => {
    try { const r = await work(); if (r.ok) then(r.id); else { setErrors(r.errors); focusError(); } } catch { setErrors({ form: t(['ماوصلناش للموقع. حدّث الصفحة وجرّب تاني.', 'We could not reach the app. Reload the page and try again.']) }); }
  });
  /** Fills several answers at once. */
  const fill = (x: Values) => { setV({ ...v, ...x }); setErrors({}); };
  return { t, router, v, kit, errors, pending, send, fill };
}
export const Bad = ({ errors }: { errors: Errors }) => (errors.form ? <p className="err" role="alert" tabIndex={-1} style={{ marginBottom: 12 }}>{errors.form}</p> : null);
const count = (x: string | undefined) => { const n = Number(readNumber(x) ?? 0); return Number.isInteger(n) ? n : 0; };

/** Reads the terms far enough to show what they add up to while someone types. */
function termsOf(v: Values): Certificate | null {
  const years = count(v.years), rates = Array.from({ length: v.steps === 'yes' ? years : 1 }, (_, i) => readNumber(v[`rate${i + 1}`]));
  if (!/^\d{4}-\d\d-\d\d$/.test(v.startsOn ?? '') || v.startsOn! < '1950' || years < 1 || years > 10 || rates.some(r => !r || !(Number(r) > 0) || Number(r) > 100)) return null;
  return { assetId: '', rates: rates as string[], pays: PAYS.find(p => p === v.pays) ?? 'month', startsOn: v.startsOn!, endsOn: addMonths(v.startsOn!, years * 12) };
}
function Terms({ kit }: { kit: FieldKit }) {
  const { t, v } = kit, years = Math.min(10, Math.max(1, count(v.years)));
  return <>
    <Input k="startsOn" kit={kit} kind="date" label={['تاريخ الربط', 'Opened on']} />
    <Input k="years" kit={kit} label={['مدتها كام سنة', 'Length in years']} />
    <Pick k="pays" kit={kit} label={['العائد بينزل', 'Interest is paid']} options={PAYS.map(k => [k, t(PAYS_NAME[k])])} />
    {years > 1 ? <Pick k="steps" kit={kit} label={['نسبة العائد', 'Interest rate']} options={[['no', t(['ثابتة كل السنين', 'Same every year'])], ['yes', t(['بتتغير كل سنة', 'Changes each year'])]]} /> : null}
    {Array.from({ length: v.steps === 'yes' ? years : 1 }, (_, i) => <Input key={i} k={`rate${i + 1}`} kit={kit} label={v.steps === 'yes' ? [`السنة ${i + 1} %`, `Year ${i + 1}, %`] : ['العائد في السنة %', 'Interest a year, %']} />)}
  </>;
}

export function CertificateForm({ accounts, view, today, editing, principal }: { accounts: Account[]; view: View; today: string; editing?: Certificate; principal?: string }) {
  const lang = view.lang, f = formatter({ ...view, hide: false }), [ids] = useState(() => [crypto.randomUUID(), crypto.randomUUID()] as const);
  const years = editing ? Math.max(1, Math.round((Date.parse(editing.endsOn) - Date.parse(editing.startsOn)) / 864e5 / 365.25)) : 3;
  const { t, router, v, kit, errors, pending, send } = useForm(lang, { currency: 'EGP', years: String(years), pays: editing?.pays ?? 'month', steps: editing && editing.rates.length > 1 ? 'yes' : 'no', startsOn: editing?.startsOn ?? '', accountId: '', ...Object.fromEntries((editing?.rates ?? []).map((r, i) => [`rate${i + 1}`, new D(r).toFixed()])) }, today);
  const terms = termsOf(v), sum = new D(principal ?? readNumber(v.principal) ?? 0), due = terms && sum.gt(0) ? payouts(terms, sum) : [], money = t(CURRENCY[v.currency as Currency]);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => (editing ? changeCertificate(v, editing.assetId) : saveCertificate(v, ids[0], ids[1])), id => { router.push(`/assets/${id}`); router.refresh(); }); }}>
    <div className="fields two">
      {editing ? null : <><Input k="name" kit={kit} kind="text" full label={['اسم الشهادة أو البنك', 'Certificate or bank']} hint={t(['مثلًا: شهادة البنك الأهلي', 'For example: National Bank certificate'])} />
        <Input k="principal" kit={kit} label={['المبلغ', 'Amount']} /><Select k="currency" kit={kit} label={['العملة', 'Currency']} options={CURRENCIES.map(c => [c, t(CURRENCY[c])])} /></>}
      <Terms kit={kit} />
      {editing ? null : <Select k="accountId" kit={kit} full label={['فلوسها جت منين', 'Where the money came from']} hint={t(['لو اخترت حساب، المبلغ هيتخصم منه يوم الربط.', 'If you choose an account, the amount leaves it on the opening day.'])} options={[['', t(['كانت عندي قبل كده، أو من برّه محفظتي', 'I already had it, or from outside'])], ...accounts.filter(a => a.currency === v.currency).map((a): [string, string] => [a.id, a.name])]} />}
    </div>
    <div className="preview" aria-live="polite">{due.length && terms ? <dl>
      <Line t={t} k={terms.pays === 'end' ? ['العائد في الآخر', 'Interest at the end'] : ['كل دفعة عائد', 'Each interest payment']}><Num>{f.own(due[0]!.amount)}</Num> {money}</Line>
      <Line t={t} k={['العائد كله لحد ما تخلص', 'Total interest to the end']}><Num>{f.own(due.reduce((s, d) => s.plus(d.amount), new D(0)))}</Num> {money}</Line>
      <Line t={t} k={['هتخلص يوم', 'Matures on']}>{dateText(terms.endsOn, lang)}</Line></dl> : <p className="s">{t(['اكتب البيانات، وهتشوف العائد هنا قبل ما تحفظ.', 'Fill this in to see the interest here before you save.'])}</p>}</div>
    <Bad errors={errors} />
    <div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(pending ? ['بيتحفظ…', 'Saving…'] : editing ? ['احفظ التعديل', 'Save changes'] : ['أضف الشهادة', 'Add certificate'])}</button><Link className="btn" href={editing ? `/assets/${editing.assetId}` : '/assets'}>{t(['إلغاء', 'Cancel'])}</Link></div>
  </form>;
}

export function CircleForm({ view, today, editing }: { view: View; today: string; editing?: Circle }) {
  const lang = view.lang, f = formatter({ ...view, hide: false }), [ids] = useState(() => ({ asset: crypto.randomUUID(), liability: crypto.randomUUID(), tx: crypto.randomUUID() }));
  const { t, router, v, kit, errors, pending, send } = useForm(lang, editing ? { turn: String(editing.turn), startsOn: editing.startsOn } : { every: 'month', received: 'no', paidBefore: '0' }, today);
  const members = editing?.members ?? count(v.members), turn = count(v.turn), each = new D(editing?.installment ?? readNumber(v.installment) ?? 0), every = editing?.every ?? EVERY.find(x => x === v.every) ?? 'month', set = each.gt(0) && members > 1 && members <= 100;
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => (editing ? changeCircle(v, editing.assetId) : saveCircle(v, ids)), id => { router.push(`/assets/${id}`); router.refresh(); }); }}>
    <div className="fields two">
      {editing ? null : <><Input k="name" kit={kit} kind="text" full label={['اسم الجمعية', 'Name of the circle']} hint={t(['مثلًا: جمعية الشغل', 'For example: work circle'])} />
        <Input k="installment" kit={kit} label={['القسط بالجنيه', 'Each payment, in pounds']} /><Input k="members" kit={kit} label={['عدد الأقساط أو الأشخاص', 'Number of payments or members']} />
        <Pick k="every" kit={kit} label={['بتدفع كل قد إيه', 'You pay']} options={EVERY.map(k => [k, t(EVERY_NAME[k])])} /></>}
      <Input k="startsOn" kit={{ ...kit, today: '2100-01-01' }} kind="date" label={['تاريخ أول قسط', 'First payment on']} />
      <Input k="turn" kit={kit} label={['دورك في القبض رقم كام', 'Your turn is number']} />
      {editing ? null : <><Input k="paidBefore" kit={kit} label={['دفعت كام قسط لحد دلوقتي', 'Payments you made so far']} /><Pick k="received" kit={kit} label={['قبضت دورك؟', 'Have you had your turn?']} options={[['no', t(['لسه', 'Not yet'])], ['yes', t(['قبضت', 'Yes'])]]} /></>}
    </div>
    <div className="preview" aria-live="polite">{set ? <dl><Line t={t} k={['هتقبض', 'You receive']}><Num>{f.own(each.times(members))}</Num> {t(CURRENCY.EGP)}</Line>
      {/^\d{4}-\d\d-\d\d$/.test(v.startsOn ?? '') && turn >= 1 && turn <= members ? <><Line t={t} k={['يوم', 'On']}>{dateText(payDay({ startsOn: v.startsOn!, every }, turn), lang)}</Line><Line t={t} k={['آخر قسط يوم', 'Last payment on']}>{dateText(payDay({ startsOn: v.startsOn!, every }, members), lang)}</Line></> : null}</dl>
      : <p className="s">{t(['اللي بتدفعه قبل دورك بيتحسب فلوس ليك، واللي فاضل بعد ما تقبض بيتحسب عليك.', 'What you pay before your turn counts as money owed to you. What is left after it counts as money you owe.'])}</p>}</div>
    <Bad errors={errors} />
    <div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(pending ? ['بيتحفظ…', 'Saving…'] : editing ? ['احفظ التعديل', 'Save changes'] : ['أضف الجمعية', 'Add circle'])}</button><Link className="btn" href={editing ? `/assets/${editing.assetId}` : '/assets'}>{t(['إلغاء', 'Cancel'])}</Link></div>
  </form>;
}

export function CircleStep({ kind, id, paid, accounts, lang, today, main }: { kind: 'pay' | 'receive'; id: string; paid: number; accounts: Account[]; lang: Lang; today: string; main?: boolean }) {
  const { t, router, v, kit, errors, pending, send } = useForm(lang, { date: today, accountId: accounts[0]?.id ?? '' }, today), [open, setOpen] = useState(false), [ids, renew] = useState(() => ({ a: crypto.randomUUID(), b: crypto.randomUUID() }));
  const name = kind === 'pay' ? t([`سجّل القسط رقم ${paid + 1}`, `Record payment ${paid + 1}`]) : t(['سجّل إني قبضت', 'Record that I received it']);
  if (!open) return <button className={`btn${main ? ' p' : ''}`} onClick={() => setOpen(true)}>{name}</button>;
  return <form className="full" noValidate onSubmit={e => { e.preventDefault(); send(() => moveCircle(kind, id, ids, v.date, v.accountId, paid), () => { setOpen(false); renew({ a: crypto.randomUUID(), b: crypto.randomUUID() }); router.refresh(); }); }}>
    <div className="fields two"><Input k="date" kit={kit} kind="date" label={['التاريخ', 'Date']} /><Select k="accountId" kit={kit} label={kind === 'pay' ? ['دفعت من', 'Paid from'] : ['الفلوس نزلت على', 'Money went into']} options={[...accounts.map((a): [string, string] => [a.id, a.name]), ['', t(kind === 'pay' ? ['فلوس من برّه محفظتي', 'Money from outside'] : ['برّه محفظتي', 'Outside my portfolio'])]]} /></div>
    <div className="gap"><Bad errors={errors} /></div><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{pending ? t(['بيتحفظ…', 'Saving…']) : name}</button><button type="button" className="btn" onClick={() => setOpen(false)}>{t(['إلغاء', 'Cancel'])}</button></div>
  </form>;
}
