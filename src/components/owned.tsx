'use client';
import { useState } from 'react';
import { dateOwed, moveOwed, removeCar, renewCar, saveCar, saveOwed } from '@/app/actions/owned';
import { CURRENCY, tr, type Lang } from '@/lib/i18n';
import type { Car, CarDate } from '@/lib/schedule';
import { CURRENCIES, type Currency } from '@/lib/types';
import { Problem, useAction } from './buttons';
import { Input, Select } from './fields';
import { Sure } from './plans';
import { Bad, useForm, type Account } from './savings-forms';

export function OwedForm({ lang, today, accounts }: { lang: Lang; today: string; accounts: Account[] }) {
  const [ids] = useState(() => [crypto.randomUUID(), crypto.randomUUID()] as const), { t, router, v, kit, errors, pending, send } = useForm(lang, { name: '', amount: '', currency: 'EGP', date: today, dueOn: '', accountId: '' }, today);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => saveOwed(v, ids[0], ids[1]), id => { router.push(`/owed/${id}`); router.refresh(); }); }}>
    <div className="fields two"><Input k="name" kit={kit} kind="text" full label={['مين؟', 'Who?']} hint={t(['مثلًا: أحمد', 'For example: Ahmed'])} /><Input k="amount" kit={kit} label={['عليه كام؟', 'How much do they owe you?']} /><Select k="currency" kit={kit} label={['العملة', 'Currency']} options={CURRENCIES.map(c => [c, t(CURRENCY[c])])} />
      <Input k="date" kit={kit} kind="date" label={['خدها يوم', 'Lent on']} /><Input k="dueOn" kit={kit} kind="day" label={['هيرجّعها يوم (اختياري)', 'Due back on (optional)']} />
      <Select k="accountId" kit={kit} full label={['الفلوس طلعت منين؟', 'Where did the money come from?']} hint={t(['لو اخترت حساب، المبلغ هيتخصم منه. ثروتك مش بتتغير، لأن الفلوس لسه ليك.', 'If you choose an account, the amount leaves it. Your net worth stays the same, because the money is still yours.'])} options={[['', t(['سلفة قديمة، أو من برّه محفظتي', 'Lent before, or from outside my portfolio'])], ...accounts.filter(a => a.currency === v.currency).map((a): [string, string] => [a.id, a.name])]} /></div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ', 'Save'])}</button></div></form>;
}
export function OwedMove({ kind, id, left, currency, accounts, lang, today, main }: { kind: 'back' | 'more'; id: string; left: string; currency: Currency; accounts: Account[]; lang: Lang; today: string; main?: boolean }) {
  const [open, setOpen] = useState(false), [tx, renew] = useState(() => crypto.randomUUID()), { t, router, v, kit, errors, pending, send } = useForm(lang, { amount: kind === 'back' ? left : '', date: today, accountId: accounts[0]?.id ?? '' }, today), back = kind === 'back', name = t(back ? ['رجعتلي فلوس', 'They paid me back'] : ['سلّفت تاني', 'I lent them more']);
  if (!open) return <button type="button" className={`btn${main ? ' p' : ''}`} onClick={() => setOpen(true)}>{name}</button>;
  return <form className="full" noValidate onSubmit={e => { e.preventDefault(); send(() => moveOwed(kind, v, id, tx), () => { setOpen(false); renew(crypto.randomUUID()); router.refresh(); }); }}>
    <div className="fields two"><Input k="amount" kit={kit} label={['المبلغ', 'Amount']} hint={t(CURRENCY[currency])} /><Input k="date" kit={kit} kind="date" label={['التاريخ', 'Date']} /><Select k="accountId" kit={kit} full label={back ? ['الفلوس راحت على', 'Money went into'] : ['الفلوس طلعت من', 'Money came from']} options={[...accounts.map((a): [string, string] => [a.id, a.name]), ['', t(back ? ['برّه محفظتي، أو سامحته فيها', 'Outside my portfolio, or I let it go'] : ['من برّه محفظتي', 'Outside my portfolio'])]]} /></div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ', 'Save'])}</button><button type="button" className="btn" onClick={() => setOpen(false)}>{t(['إلغاء', 'Cancel'])}</button></div></form>;
}
export function OwedDate({ id, dueOn, lang, today }: { id: string; dueOn: string | null; lang: Lang; today: string }) {
  const { t, router, v, kit, errors, pending, send } = useForm(lang, { dueOn: dueOn ?? '' }, today);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => dateOwed(v, id), () => router.refresh()); }}><div className="fields"><Input k="dueOn" kit={kit} kind="day" label={['هيرجّعها يوم', 'Due back on']} hint={t(['هتظهر في التقويم، ونفكّرك قبلها بـ3 أيام.', 'It shows in the calendar, and we remind you three days before.'])} /></div><Bad errors={errors} /><div className="act"><button className="btn" disabled={pending} aria-busy={pending}>{t(['احفظ الميعاد', 'Save the date'])}</button></div></form>;
}

/** Asks for a car's dates, and for its value too when it is not among the assets yet. */
export function CarForm({ lang, today, others, car }: { lang: Lang; today: string; others: { id: string; name: string }[]; car?: Car }) {
  const [ids] = useState(() => [crypto.randomUUID(), crypto.randomUUID()] as const), { t, router, v, kit, errors, pending, send } = useForm(lang, { which: '', name: '', price: '', cost: '', acquiredOn: '', licenceOn: car?.licenceOn ?? '', insuranceOn: car?.insuranceOn ?? '', servicedOn: car?.servicedOn ?? '', serviceEvery: String(car?.serviceEvery ?? 6) }, today), fresh = !car && !v.which;
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => saveCar(v, car?.assetId ?? (v.which || ids[0]), ids[1]), () => { router.push('/cars'); router.refresh(); }); }}><div className="fields two">
    {!car && others.length ? <Select k="which" kit={kit} full label={['أنهي عربية؟', 'Which car?']} options={[['', t(['عربية جديدة', 'A car not listed yet'])], ...others.map((a): [string, string] => [a.id, a.name])]} /> : null}
    {fresh ? <><Input k="name" kit={kit} kind="text" full label={['العربية', 'Car']} hint={t(['مثلًا: تويوتا كورولا 2020', 'For example: Toyota Corolla 2020'])} /><Input k="price" kit={kit} label={['تساوي كام دلوقتي؟', 'What is it worth now?']} hint={t(['بالجنيه، تقدير منك', 'In pounds, your own estimate'])} /><Input k="cost" kit={kit} label={['اشتريتها بكام؟', 'What did you pay for it?']} /><Input k="acquiredOn" kit={kit} kind="date" full label={['اشتريتها إمتى؟ (اختياري)', 'When did you buy it? (optional)']} /></> : null}
    <Input k="licenceOn" kit={kit} kind="day" label={['الرخصة بتخلص (اختياري)', 'Licence expires (optional)']} /><Input k="insuranceOn" kit={kit} kind="day" label={['التأمين بيخلص (اختياري)', 'Insurance expires (optional)']} /><Input k="servicedOn" kit={kit} kind="date" label={['آخر صيانة (اختياري)', 'Last service (optional)']} /><Select k="serviceEvery" kit={kit} label={['صيانة كل', 'Service every']} options={[['3', t(['3 شهور', '3 months'])], ['6', t(['6 شهور', '6 months'])], ['12', t(['سنة', 'year'])]]} /></div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ', 'Save'])}</button>{car ? <Sure lang={lang} name={['وقّف متابعة المواعيد', 'Stop following its dates']} go={() => removeCar(car.assetId)} /> : null}</div></form>;
}
export function RenewCar({ id, what, lang }: { id: string; what: CarDate; lang: Lang }) {
  const t = tr(lang), a = useAction(lang);
  return <><button type="button" className="btn t" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => renewCar(id, what))}>{what === 'service' ? t(['اتعملت النهارده', 'Done today']) : t(['جدّدته لسنة', 'Renewed for a year'])}</button><Problem text={a.error} /></>;
}
