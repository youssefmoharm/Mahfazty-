'use client';
import { useState } from 'react';
import { acceptShare, leaveShare, saveShare, stopShare } from '@/app/actions/sharing';
import { SHARE_CONSENT } from '@/lib/family';
import { tr, type Lang } from '@/lib/i18n';
import { Problem, useAction } from './buttons';
import { Input } from './fields';
import { Bad, useForm } from './savings-forms';

export function ShareForm({ lang, today, name, assets }: { lang: Lang; today: string; name: string; assets: { id: string; name: string; value: string }[] }) {
  const [id] = useState(() => crypto.randomUUID()), [picked, pick] = useState<string[]>([]), [agree, setAgree] = useState(false), { t, router, v, kit, errors, pending, send } = useForm(lang, { owner: name, email: '' }, today);
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => saveShare({ ...v, agree: agree ? 'yes' : 'no' }, id, picked), () => { router.push('/sharing'); router.refresh(); }); }}>
    <div className="fields two"><Input k="email" kit={kit} kind="text" label={['إيميل الشخص', 'Their email']} /><Input k="owner" kit={kit} kind="text" label={['اسمك اللي هيظهر له', 'Your name, as they see it']} /></div>
    <fieldset className="picks"><legend>{t(['هيشوف إيه؟', 'What will they see?'])}</legend>{assets.map(a => <label className="item pickrow" key={a.id}><span><input type="checkbox" checked={picked.includes(a.id)} onChange={e => pick(e.target.checked ? [...picked, a.id] : picked.filter(x => x !== a.id))} /><b>{a.name}</b></span><b className="n">{a.value}</b></label>)}</fieldset>
    <label className="agree"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /><span>{t(SHARE_CONSENT)}</span></label>
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['ابدأ المشاركة', 'Start sharing'])}</button></div></form>;
}
export function StopShare({ id, lang }: { id: string; lang: Lang }) {
  const t = tr(lang), a = useAction(lang), [armed, arm] = useState(false);
  return <><button className="btn d t" disabled={a.pending} aria-busy={a.pending} onClick={() => (armed ? a.run(() => stopShare(id)) : arm(true))}>{armed ? t(['أكّد الإيقاف', 'Confirm']) : t(['وقّف المشاركة', 'Stop sharing'])}</button><Problem text={a.error} /></>;
}
export function Accept({ id, lang }: { id: string; lang: Lang }) {
  const t = tr(lang), a = useAction(lang);
  return <><button className="btn p t" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => acceptShare(id), () => a.router.push(`/sharing/${id}`))}>{t(['اقبل الدعوة', 'Accept'])}</button><Leave id={id} lang={lang} word={t(['ارفض', 'Decline'])} /><Problem text={a.error} /></>;
}
export function Leave({ id, lang, word }: { id: string; lang: Lang; word: string }) {
  const a = useAction(lang);
  return <><button className="btn t" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => leaveShare(id), () => { a.router.push('/sharing'); a.router.refresh(); })}>{word}</button><Problem text={a.error} /></>;
}
export function CopyLink({ lang, text }: { lang: Lang; text: string }) {
  const t = tr(lang), [done, setDone] = useState(false);
  return <button type="button" className="btn t" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); } catch { setDone(false); } }}>{done ? t(['اتنسخت', 'Copied']) : t(['انسخ الدعوة', 'Copy the invitation'])}</button>;
}
