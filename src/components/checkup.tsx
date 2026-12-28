'use client';
import { clearMix, saveCheckup, saveMix } from '@/app/actions/plans';
import { DRIFTS, MONTHS, type Checkup, type Mix } from '@/lib/checkup';
import { readNumber } from '@/lib/format';
import { CATEGORY, monthsText, type Lang } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { CATEGORIES } from '@/lib/types';
import { Problem, useAction } from './buttons';
import { Input, Pick } from './fields';
import { Bad, useForm } from './savings-forms';
import { Dot } from './ui';

export function CheckupForm({ lang, today, now }: { lang: Lang; today: string; now: Checkup }) {
  const { t, router, v, kit, errors, pending, send } = useForm(lang, { monthly: now.monthly ? new D(now.monthly).toFixed() : '', months: String(now.months) }, today);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => saveCheckup(v), () => router.refresh()); }}>
    <div className="fields"><Input k="monthly" kit={kit} label={['بيتك بيصرف كام في الشهر؟', 'What does a month cost you?']} hint={t(['بالجنيه، والأقساط والإيجار محسوبين. رقم تقريبي كفاية.', 'In pounds, with installments and rent. A rough figure is enough.'])} />
      <Pick k="months" kit={kit} label={['عايز تأمّن كام شهر؟', 'How many months do you want covered?']} options={MONTHS.map(n => [String(n), t(monthsText(n))])} /></div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(now.monthly ? ['احفظ', 'Save'] : ['احسب', 'Work it out'])}</button></div></form>;
}

export function MixForm({ lang, today, mix, now, drift }: { lang: Lang; today: string; mix: Mix | null; now: Mix; drift: number }) {
  const text = (m: Mix) => Object.fromEntries(CATEGORIES.map(k => [k, m[k] ? String(m[k]) : ''])), { t, router, v, kit, errors, pending, send, fill } = useForm(lang, { ...text(mix ?? {}), drift: String(drift) }, today), a = useAction(lang);
  const sum = CATEGORIES.reduce((s, k) => s + Number(readNumber(v[k]) ?? 0), 0), left = 100 - sum;
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => saveMix(v), () => router.refresh()); }}>
    {Object.keys(now).length ? <button type="button" className="btn t mb" onClick={() => fill(text(now))}>{t(['ابدأ من توزيعي دلوقتي', 'Start from my split now'])}</button> : null}
    <div className="shares">{CATEGORIES.map(k => <div className="share" key={k}><label htmlFor={`m-${k}`}><Dot c={k} />{t(CATEGORY[k])}</label><span className="pc"><input id={`m-${k}`} inputMode="numeric" maxLength={3} autoComplete="off" value={v[k] ?? ''} placeholder="0" onChange={e => kit.set(k, e.target.value)} /><span aria-hidden="true">%</span></span></div>)}</div>
    <p className={left ? 'sumline' : 'sumline good'} role="status">{left === 0 ? t(['المجموع 100%، تمام.', 'It adds up to 100%.']) : left > 0 ? t([`فاضل ${left}% توزّعهم.`, `${left}% left to share out.`]) : t([`زيادة ${-left}%. قلّل حاجة.`, `${-left}% too much. Lower something.`])}</p>
    <div className="fields gap"><Pick k="drift" kit={kit} label={['نبّهني لما نوع يبعد', 'Tell me when a kind moves by']} options={DRIFTS.map(n => [String(n), `${n}%`])} /></div>
    <div className="gap"><Bad errors={errors} /></div><div className="act"><button className="btn p" disabled={pending || left !== 0} aria-busy={pending}>{t(['احفظ التوزيع', 'Save the split'])}</button>{mix ? <button type="button" className="btn d" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(clearMix, () => { fill(text({})); a.router.refresh(); })}>{t(['الغي التوزيع', 'Remove it'])}</button> : null}<Problem text={a.error} /></div></form>;
}
