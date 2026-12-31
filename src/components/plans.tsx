'use client';
import { useState } from 'react';
import { addPlan, changePlan, payPlanItem, removePlan, removePlanItem, repeatPlan, savePlanItem } from '@/app/actions/plans';
import type { Result } from '@/server/change';
import { formatter, type View } from '@/lib/format';
import { dateText, tr, type Lang, type Pair } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { PAYER, PAYERS, STARTERS, type Plan, type PlanItem, type PlanKind } from '@/lib/plans';
import { Problem, useAction } from './buttons';
import { Input, Select, type FieldKit } from './fields';
import { Bad, useForm } from './savings-forms';
import { Num } from './ui';

const plain = (x: string | null | undefined) => (!x || new D(x).isZero() ? '' : new D(x).toFixed());
/** Deletes on the second press, so a slip of the finger changes nothing. */
export function Sure({ lang, name, go, then, small }: { lang: Lang; name: Pair; go: () => Promise<Result>; then?: string; small?: boolean }) {
  const t = tr(lang), a = useAction(lang), [armed, arm] = useState(false);
  return <><button type="button" className={`btn d${small ? ' t' : ''}`} disabled={a.pending} aria-busy={a.pending} onClick={() => (armed ? a.run(go, () => { if (then) a.router.push(then); a.router.refresh(); }) : arm(true))}>{armed ? t(['أكّد المسح', 'Confirm deletion']) : t(name)}</button><Problem text={a.error} /></>;
}
const MineField = ({ kit }: { kit: FieldKit }) => <Select k="mine" kit={kit} label={['بتحوّش لنصيب مين؟', 'Whose share are you saving for?']} options={[['all', kit.t(['الكل', 'Everyone'])], ...PAYERS.filter(p => p !== 'together').map((p): [string, string] => [p, kit.t(PAYER[p])])]} />;
const DUE: Record<PlanKind, Pair> = { wedding: ['ميعاد الفرح (اختياري)', 'Wedding date (optional)'], school: ['آخر ميعاد دفع (اختياري)', 'Last payment day (optional)'], season: ['أول رمضان', 'First day of Ramadan'] };

export function PlanForm({ lang, today, kind, name, dueOn }: { lang: Lang; today: string; kind: PlanKind; name: string; dueOn: string }) {
  const [id] = useState(() => crypto.randomUUID()), { t, router, v, kit, errors, pending, send } = useForm(lang, { kind, name, dueOn, mine: 'all' }, today), list = STARTERS[kind].items, two = kind !== 'wedding';
  const cell = (k: string, label: string, type: 'text' | 'date' = 'text') => <input id={`f-${k}`} aria-label={label} type={type} inputMode={type === 'text' ? 'decimal' : undefined} autoComplete="off" maxLength={type === 'text' ? 16 : undefined} placeholder={type === 'text' ? '0' : undefined} value={v[k] ?? ''} aria-invalid={errors[k] ? true : undefined} onChange={e => kit.set(k, e.target.value)} />;
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => addPlan(v, id), x => { router.push(`/plans/${x}`); router.refresh(); }); }}>
    <div className="fields two"><Input k="name" kit={kit} kind="text" label={['الاسم', 'Name']} hint={kind === 'school' ? t(['مثلًا: مدرسة مالك 2027', 'For example: Malek’s school 2027']) : undefined} /><Input k="dueOn" kit={kit} kind="day" label={DUE[kind]} hint={kind === 'season' ? t(['تقديري، والرؤية ممكن تقدّمه أو تأخره يوم.', 'An estimate. The sighting can move it by a day.']) : undefined} />{kind === 'wedding' ? <MineField kit={kit} /> : null}</div>
    <fieldset className="gap"><legend>{t(['المصاريف المتوقعة بالجنيه', 'Expected costs, in pounds'])}</legend><p className="s">{t(['اكتب اللي تعرفه وسيب الباقي فاضي. تقدر تضيف وتعدّل بعدين.', 'Fill in what you know and leave the rest empty. You can add and change things later.'])}</p>
      <div className={`grid-in${two ? ' trio' : ''}`}><span className="gap0" /><b className="s">{t(kind === 'season' ? ['السنة دي', 'This year'] : ['المبلغ', 'Amount'])}</b>{two ? <b className="s">{t(kind === 'season' ? ['السنة اللي فاتت', 'Last year'] : ['ميعاد الدفع', 'Due on'])}</b> : null}
        {list.map(([n], i) => <div className="grid-row" key={n[1]}><label htmlFor={`f-a${i}`}>{t(n)}</label>{cell(`a${i}`, t(n))}{kind === 'season' ? cell(`l${i}`, `${t(n)}، ${t(['السنة اللي فاتت', 'last year'])}`) : kind === 'school' ? cell(`d${i}`, `${t(n)}، ${t(['ميعاد الدفع', 'due on'])}`, 'date') : null}{errors[`a${i}`] || errors[`l${i}`] || errors[`d${i}`] ? <span className="err">{errors[`a${i}`] || errors[`l${i}`] || errors[`d${i}`]}</span> : null}</div>)}</div></fieldset>
    <div className="gap"><Bad errors={errors} /></div><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ الخطة', 'Save the plan'])}</button></div></form>;
}

export function PlanSettings({ lang, today, plan }: { lang: Lang; today: string; plan: Plan }) {
  const { t, router, v, kit, errors, pending, send } = useForm(lang, { name: plan.name, dueOn: plan.dueOn ?? '', saved: plain(plan.saved), mine: plan.mine }, today);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => changePlan(v, plan.id), () => router.refresh()); }}>
    <div className="fields"><Input k="saved" kit={kit} label={['معاك كام على جنب للخطة دي؟', 'How much have you set aside for this?']} hint={t(['بالجنيه. لما تدفع بند من الفلوس دي، قلّل الرقم.', 'In pounds. When you pay for something out of it, lower this figure.'])} />{plan.kind === 'wedding' ? <MineField kit={kit} /> : null}<Input k="dueOn" kit={kit} kind="day" label={DUE[plan.kind]} /><Input k="name" kit={kit} kind="text" label={['الاسم', 'Name']} /></div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ', 'Save'])}</button><Sure lang={lang} name={['امسح الخطة', 'Delete the plan']} go={() => removePlan(plan.id)} then="/plans" /></div></form>;
}

function ItemForm({ lang, today, plan, item, close }: { lang: Lang; today: string; plan: Plan; item?: PlanItem; close: () => void }) {
  const [id] = useState(() => item?.id ?? crypto.randomUUID()), { t, router, v, kit, errors, pending, send } = useForm(lang, { name: item?.name ?? '', planned: plain(item?.planned), paid: plain(item?.paid), last: plain(item?.last), payer: item?.payer ?? 'together', dueOn: item?.dueOn ?? '' }, today);
  return <form className="itemform" noValidate onSubmit={e => { e.preventDefault(); send(() => savePlanItem(v, plan.id, id), () => { close(); router.refresh(); }); }}>
    <div className="fields two"><Input k="name" kit={kit} kind="text" full label={['البند', 'Item']} /><Input k="planned" kit={kit} label={['هيتكلف كام', 'Expected cost']} /><Input k="paid" kit={kit} label={['اتدفع منه كام', 'Paid so far']} />
      {plan.kind === 'wedding' ? <Select k="payer" kit={kit} label={['على مين؟', 'Who pays?']} options={PAYERS.map(p => [p, t(PAYER[p])])} /> : plan.kind === 'season' ? <Input k="last" kit={kit} label={['صرفت كام السنة اللي فاتت؟', 'Spent last year']} /> : null}<Input k="dueOn" kit={kit} kind="day" label={['ميعاد الدفع (اختياري)', 'Due on (optional)']} /></div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ', 'Save'])}</button><button type="button" className="btn" onClick={close}>{t(['إلغاء', 'Cancel'])}</button>{item ? <Sure small lang={lang} name={['امسح البند', 'Delete item']} go={() => removePlanItem(plan.id, item.id)} /> : null}</div></form>;
}
export function PlanItems({ view, today, plan }: { view: View; today: string; plan: Plan }) {
  const { lang } = view, t = tr(lang), f = formatter(view), a = useAction(lang), [open, setOpen] = useState<string | null>(null), close = () => setOpen(null);
  return <>{plan.items.length ? plan.items.map(i => { const planned = new D(i.planned), paid = new D(i.paid), done = paid.gt(0) && paid.gte(planned), late = !done && !!i.dueOn && i.dueOn <= today && planned.gt(0);
    if (open === i.id) return <ItemForm key={i.id} {...{ lang, today, plan, close }} item={i} />;
    return <div className="planitem" key={i.id}><div><b className={done ? 'paid' : ''}>{i.name}</b><p className="s">{[plan.kind === 'wedding' && i.payer ? t(PAYER[i.payer]) : '', i.dueOn ? dateText(i.dueOn, lang) : '', late ? t(['ميعاده جه', 'due']) : ''].filter(Boolean).join(t(['، ', ', ']))}</p></div>
      <div className="sumcell"><b><Num>{planned.isZero() && paid.isZero() ? '—' : f.whole(planned)}</Num></b><span className="s">{done ? paid.gt(planned) ? <>{t(['اتدفع ', 'Paid '])}<Num>{f.whole(paid)}</Num></> : t(['اتدفع', 'Paid']) : paid.gt(0) ? <>{t(['فاضل ', 'Left '])}<Num>{f.whole(planned.minus(paid))}</Num></> : null}</span></div>
      <div className="act">{!done && planned.gt(0) ? <button type="button" className="btn t" disabled={a.pending} aria-busy={a.pending} aria-label={t([`${i.name}: اتدفع`, `${i.name}: paid`])} onClick={() => a.run(() => payPlanItem(plan.id, i.id))}>{t(['اتدفع', 'Paid'])}</button> : null}<button type="button" className="btn t" aria-label={t([`عدّل ${i.name}`, `Edit ${i.name}`])} onClick={() => setOpen(i.id)}>{t(['عدّل', 'Edit'])}</button></div></div>; }) : <p className="s">{t(['لسه مفيش بنود. ضيف أول واحد.', 'There are no items yet. Add the first one.'])}</p>}
    <Problem text={a.error} />{open === 'new' ? <ItemForm {...{ lang, today, plan, close }} /> : <button type="button" className="btn gap" onClick={() => setOpen('new')}>{t(['أضف بند', 'Add an item'])}</button>}</>;
}
export function RepeatPlan({ lang, today, plan, name, dueOn }: { lang: Lang; today: string; plan: Plan; name: string; dueOn: string }) {
  const [id] = useState(() => crypto.randomUUID()), [open, setOpen] = useState(false), { t, router, v, kit, errors, pending, send } = useForm(lang, { name, dueOn }, today);
  if (!open) return <button type="button" className="btn" onClick={() => setOpen(true)}>{t(['ابدأ السنة الجاية من دي', 'Start next year from this one'])}</button>;
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => repeatPlan(v, plan.id, id), x => { router.push(`/plans/${x}`); router.refresh(); }); }}><div className="fields"><Input k="name" kit={kit} kind="text" label={['الاسم', 'Name']} /><Input k="dueOn" kit={kit} kind="day" label={DUE[plan.kind]} /></div><Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['ابدأها', 'Start it'])}</button><button type="button" className="btn" onClick={() => setOpen(false)}>{t(['إلغاء', 'Cancel'])}</button></div></form>;
}
