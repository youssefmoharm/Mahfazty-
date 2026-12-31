'use client';
import { useState } from 'react';
import { deleteGoal, saveGoal } from '@/app/actions/tools';
import type { Goal } from '@/lib/goals';
import { CURRENCY, tr, type Lang } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { CURRENCIES } from '@/lib/types';
import { Problem, useAction } from './buttons';
import { Input, Select } from './fields';
import { Bad, useForm } from './savings-forms';

export function GoalForm({ lang, today, assets, goal, start }: { lang: Lang; today: string; assets: { id: string; name: string; value: string }[]; goal?: Goal; start?: { name: string; target: string; assets: string[] } }) {
  const [id] = useState(() => goal?.id ?? crypto.randomUUID()), [picked, pick] = useState(goal?.assets ?? start?.assets ?? []);
  const { t, router, v, kit, errors, pending, send } = useForm(lang, { name: goal?.name ?? start?.name ?? '', target: goal ? new D(goal.target).toFixed() : start?.target ?? '', currency: goal?.currency ?? 'EGP', dueOn: goal?.dueOn ?? '' }, today);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => saveGoal(v, id, picked), () => { router.push('/goals'); router.refresh(); }); }}>
    <div className="fields two">
      <Input k="name" kit={kit} kind="text" full label={['الهدف', 'Goal']} hint={t(['مثلًا: عربية، أو مقدم شقة', 'For example: a car, or a down payment'])} />
      <Input k="target" kit={kit} label={['المبلغ المطلوب', 'Amount needed']} /><Select k="currency" kit={kit} label={['العملة', 'Currency']} options={CURRENCIES.map(c => [c, t(CURRENCY[c])])} />
      <div className="f full"><label htmlFor="f-dueOn">{t(['عايز توصله إمتى؟ (اختياري)', 'By when? (optional)'])}</label><input id="f-dueOn" type="date" min={today} value={v.dueOn} onChange={e => kit.set('dueOn', e.target.value)} aria-invalid={!!errors.dueOn} />{errors.dueOn ? <span className="err">{errors.dueOn}</span> : null}</div>
    </div>
    <fieldset className="picks"><legend>{t(['إيه من أصولك بيتحسب للهدف ده؟', 'Which of your assets count towards it?'])}</legend>
      {assets.length ? assets.map(a => <label className="item pickrow" key={a.id}><span><input type="checkbox" checked={picked.includes(a.id)} onChange={e => pick(e.target.checked ? [...picked, a.id] : picked.filter(x => x !== a.id))} /><b>{a.name}</b></span><b className="n">{a.value}</b></label>) : <p className="s">{t(['لسه مفيش أصول. احفظ الهدف دلوقتي واختارها بعدين.', 'There are no assets yet. Save the goal now and choose them later.'])}</p>}</fieldset>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ الهدف', 'Save goal'])}</button></div>
  </form>;
}
export function DeleteGoal({ id, lang }: { id: string; lang: Lang }) {
  const t = tr(lang), a = useAction(lang), [armed, arm] = useState(false);
  return <><button className="btn d" disabled={a.pending} aria-busy={a.pending} onClick={() => (armed ? a.run(() => deleteGoal(id), () => { a.router.push('/goals'); a.router.refresh(); }) : arm(true))}>{armed ? t(['أكّد المسح', 'Confirm deletion']) : t(['امسح الهدف', 'Delete goal'])}</button><Problem text={a.error} /></>;
}
