'use client';
import { useRouter } from 'next/navigation';
import { createContext, use, useActionState, useState, type ReactNode } from 'react';
import { confirmSetup, renewCodes, secondStep, signOutDevices, stopTwoStep, type CodeState } from '@/app/actions/security';
import { tr, type Lang, type Pair } from '@/lib/i18n';

const Fault = ({ s }: { s: CodeState }) => (s.error ? <p className="err" role="alert">{s.error}</p> : null);
const CODE: Pair = ['الكود', 'Code'], ANY: Pair = ['موبايلك مش معاك؟ اكتب كود من أكواد الطوارئ.', 'No phone with you? Enter one of your recovery codes.'];
/** `long` also takes a recovery code, which has letters in it. */
function Code({ id, lang, hint, long }: { id: string; lang: Lang; hint?: Pair; long?: boolean }) {
  const t = tr(lang);
  return <div className="f"><label htmlFor={id}>{t(CODE)}</label><input id={id} name="code" className={long ? 'code any' : 'code'} dir="ltr" required autoComplete="one-time-code" inputMode={long ? 'text' : 'numeric'} autoCapitalize="none" spellCheck={false} maxLength={long ? 20 : 8} aria-describedby={hint ? `${id}-h` : undefined} />{hint ? <span className="s" id={`${id}-h`}>{t(hint)}</span> : null}</div>;
}
export function SecondStepForm({ lang }: { lang: Lang }) {
  const [s, act, pending] = useActionState(secondStep, {});
  return <form action={act} className="fields"><Code id="code" lang={lang} hint={ANY} long /><Fault s={s} /><button className="btn p full" disabled={pending} aria-busy={pending}>{tr(lang)(['ادخل', 'Continue'])}</button></form>;
}

/** Shown once. Only their hashes are kept, so nobody can show them again. */
function Codes({ lang, list }: { lang: Lang; list: string[] }) {
  const t = tr(lang), [copied, setCopied] = useState(false);
  const file = `data:text/plain;charset=utf-8,${encodeURIComponent(`Mahfazty recovery codes\n\n${list.join('\n')}\n`)}`;
  return <div role="status"><h3>{t(['احفظ أكواد الطوارئ دي دلوقتي', 'Save these recovery codes now'])}</h3><p className="s">{t(['لو موبايلك ضاع، كل كود فيهم بيدخّلك مرة واحدة. مش هنقدر نعرضهم تاني، ومن غيرهم ومن غير موبايلك مش هتعرف تدخل. احفظهم في مكان غير الموبايل.', 'If you lose your phone, each one lets you in once. They can’t be shown again, and without them or your phone you can’t get in. Keep them somewhere other than your phone.'])}</p>
    <ul className="spare" dir="ltr">{list.map(c => <li key={c}>{c}</li>)}</ul>
    <div className="act"><a className="btn" href={file} download="mahfazty-recovery-codes.txt">{t(['نزّلهم في ملف', 'Download as a file'])}</a><button type="button" className="btn" onClick={() => navigator.clipboard.writeText(list.join('\n')).then(() => setCopied(true), () => {})}>{t(copied ? ['اتنسخوا', 'Copied'] : ['انسخهم', 'Copy'])}</button></div></div>;
}
const Show = createContext<(codes: string[]) => void>(() => {});
/** Stays in place while the page around it is drawn again with new prices, so the codes are on screen until the person says they saved them. */
export function CodesOnce({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = tr(lang), router = useRouter(), [codes, show] = useState<string[] | null>(null);
  if (!codes) return <Show value={show}>{children}</Show>;
  return <><p className="good mb">{t(['الدخول بخطوتين شغال.', 'Two-step login is on.'])}</p><Codes lang={lang} list={codes} /><p className="gap"><button type="button" className="btn p" onClick={() => { show(null); router.replace('/settings/security'); router.refresh(); }}>{t(['حفظتهم', 'I saved them'])}</button></p></>;
}
/** The same action, which also puts up the codes it returns. */
function useCodes(action: (s: CodeState, f: FormData) => Promise<CodeState>) {
  const show = use(Show);
  return useActionState(async (s: CodeState, f: FormData) => { const r = await action(s, f); if (r.codes) show(r.codes); return r; }, {});
}
export function SetupForm({ lang }: { lang: Lang }) {
  const t = tr(lang), [s, act, pending] = useCodes(confirmSetup);
  return <form action={act} className="fields"><Code id="code" lang={lang} hint={['اكتب الـ6 أرقام اللي ظهروا في التطبيق.', 'Enter the 6 digits the app shows.']} /><Fault s={s} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['شغّل الدخول بخطوتين', 'Turn on two-step login'])}</button></div></form>;
}
export function ManageTwoStep({ lang }: { lang: Lang }) {
  const t = tr(lang), [n, renew, renewing] = useCodes(renewCodes), [o, off, stopping] = useActionState(stopTwoStep, {});
  return <><details className="more"><summary>{t(['أكواد طوارئ جديدة', 'New recovery codes'])}</summary><form action={renew} className="fields" style={{ padding: '4px 0 14px' }}><p className="s">{t(['الأكواد القديمة هتبطّل تشتغل.', 'Your old ones stop working.'])}</p><Code id="new-codes" lang={lang} /><Fault s={n} /><div className="act"><button className="btn" disabled={renewing} aria-busy={renewing}>{t(['اعمل أكواد جديدة', 'Make new codes'])}</button></div></form></details>
    <details className="more"><summary>{t(['وقّف الدخول بخطوتين', 'Turn off two-step login'])}</summary><form action={off} className="fields" style={{ padding: '4px 0 14px' }}><p className="s">{t(['بعدها كلمة السر لوحدها هتكفي للدخول.', 'After this, the password alone is enough to sign in.'])}</p><Code id="off-code" lang={lang} hint={ANY} long /><Fault s={o} /><div className="act"><button className="btn d" disabled={stopping}>{t(['وقّفه', 'Turn it off'])}</button></div></form></details></>;
}
export function SignOutDevice({ lang, which, name }: { lang: Lang; which: string; name: string }) {
  const t = tr(lang), [s, act, pending] = useActionState(signOutDevices, {});
  return <form action={act} className="inline"><input type="hidden" name="which" value={which} />{which === 'others' ? <button className="btn d" disabled={pending} aria-busy={pending}>{t(['سجّل خروج كل الأجهزة التانية', 'Sign out all other devices'])}</button> : <button className="btn" disabled={pending} aria-busy={pending} aria-label={t([`سجّل خروجه: ${name}`, `Sign out: ${name}`])}>{t(['سجّل خروجه', 'Sign out'])}</button>}<Fault s={s} /></form>;
}
