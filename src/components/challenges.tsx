'use client';
import { useState } from 'react';
import { addChallenge, removeChallenge, tickWeek } from '@/app/actions/plans';
import { goalOf, weekAmount, weekStart, type Challenge } from '@/lib/challenges';
import { formatter, readNumber, type View } from '@/lib/format';
import { dateText, tr, weeksText, type Lang } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { Problem, useAction } from './buttons';
import { Input, Pick } from './fields';
import { Sure } from './plans';
import { Bad, useForm } from './savings-forms';
import { Num } from './ui';

export function ChallengeForm({ view, today }: { view: View; today: string }) {
  const [id, setId] = useState(() => crypto.randomUUID()), blank = { name: '', amount: '', weeks: '12', grows: 'no', startsOn: today }, { t, router, v, kit, errors, pending, send, fill } = useForm(view.lang, blank, today), f = formatter({ ...view, hide: false });
  const amount = readNumber(v.amount), weeks = Number(readNumber(v.weeks) ?? 0), fits = amount && new D(amount).gt(0) && Number.isInteger(weeks) && weeks >= 2 && weeks <= 52, goal = fits ? goalOf({ amount, weeks, grows: v.grows === 'yes' }) : null;
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => addChallenge(v, id), () => { setId(crypto.randomUUID()); fill(blank); router.refresh(); }); }}>
    <div className="fields two"><Input k="name" kit={kit} kind="text" full label={['بتحوّش لإيه؟', 'What are you saving for?']} hint={t(['مثلًا: المصيف', 'For example: a summer trip'])} /><Pick k="grows" kit={kit} label={['كل أسبوع', 'Every week']} options={[['no', t(['نفس المبلغ', 'The same amount'])], ['yes', t(['بيزيد كل أسبوع', 'A little more each week'])]]} /><Input k="amount" kit={kit} label={v.grows === 'yes' ? ['مبلغ أول أسبوع', 'First week’s amount'] : ['المبلغ في الأسبوع', 'Amount each week']} hint={t(['بالجنيه', 'In pounds'])} /><Input k="weeks" kit={kit} label={['كام أسبوع؟', 'How many weeks?']} hint={t(['من 2 لـ52', 'From 2 to 52'])} /><Input k="startsOn" kit={kit} kind="day" full label={['أول أسبوع يبدأ', 'First week starts']} /></div>
    <div className="preview" aria-live="polite">{goal ? <p>{t(['هتحوّش ', 'You will save '])}<b><Num>{f.own(goal)}</Num></b> {t([`جنيه في ${weeksText(weeks)[0]}.`, `pounds in ${weeksText(weeks)[1]}.`])}{v.grows === 'yes' ? <span className="s"> {t(['آخر أسبوع ', 'The last week is '])}<Num>{f.own(weekAmount({ amount: amount!, grows: true }, weeks))}</Num>.</span> : null}</p> : <p className="s">{t(['اكتب المبلغ وعدد الأسابيع، والمجموع يظهر هنا.', 'Enter the amount and the weeks to see the total.'])}</p>}</div>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['ابدأ التحدي', 'Start the challenge'])}</button></div></form>;
}
/** Every week as a button: the ones that came can be ticked, and the coming ones wait. */
export function Weeks({ c, view, now }: { c: Challenge; view: View; now: number }) {
  const { lang } = view, t = tr(lang), f = formatter(view), a = useAction(lang), done = new Set(c.done), current = now >= 1 && now <= c.weeks;
  return <>{current && !done.has(now) ? <button type="button" className="btn p full" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => tickWeek(c.id, now, true))}>{t(['حوّشت ', 'I saved '])}<Num>{f.whole(weekAmount(c, now))}</Num> {t(['الأسبوع ده', 'this week'])}</button> : null}
    <div className="weeks" role="group" aria-label={t(['الأسابيع', 'Weeks'])}>{Array.from({ length: c.weeks }, (_, i) => i + 1).map(n => <button key={n} type="button" aria-pressed={done.has(n)} disabled={a.pending || (n > now && !done.has(n))} aria-busy={a.pending} className={n === now ? 'now' : undefined} title={dateText(weekStart(c, n), lang)} aria-label={t([`الأسبوع ${n}`, `Week ${n}`])} onClick={() => a.run(() => tickWeek(c.id, n, !done.has(n)))}>{done.has(n) ? '✓' : n}</button>)}</div><Problem text={a.error} /></>;
}
export const DeleteChallenge = ({ id, lang }: { id: string; lang: Lang }) => <Sure small lang={lang} name={['امسحه', 'Delete']} go={() => removeChallenge(id)} />;
