'use client';
import Link from 'next/link';
import { startTransition, useActionState } from 'react';
import { begin, changePassword, deleteAccount, resetPassword, saveSettings, sendCode, signIn, signUp, verify, type FormState } from '@/app/actions/account';
import { CONSENT, CURRENCY, tr, type Lang, type Pair } from '@/lib/i18n';
import { CURRENCIES } from '@/lib/types';

const Field = ({ id, label, hint, ...x }: { id: string; label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <div className="f"><label htmlFor={id}>{label}</label><input id={id} name={id} required aria-describedby={hint ? `${id}-h` : undefined} {...x} />{hint ? <span className="s" id={`${id}-h`}>{hint}</span> : null}</div>
);
const Note = ({ s }: { s: FormState }) => <>{s.error ? <p className="err" role="alert">{s.error}</p> : null}{s.done ? <p className="good" role="status">{s.done}</p> : null}</>;
const Go = ({ pending, children, danger }: { pending: boolean; children: React.ReactNode; danger?: boolean }) => <button className={`btn ${danger ? 'd' : 'p'} full`} disabled={pending} aria-busy={pending}>{children}</button>;
const EMAIL: Pair = ['الإيميل', 'Email'], PASSWORD: Pair = ['كلمة السر', 'Password'], LONG: Pair = ['10 حروف على الأقل.', 'At least 10 characters.'], CODE: Pair = ['الكود اللي وصلك', 'The code we sent'];
const code = { inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 8, className: 'code', dir: 'ltr' } as const;

export function SignInForm({ lang }: { lang: Lang }) {
  const t = tr(lang), [s, act, pending] = useActionState(signIn, {});
  return <form action={act} className="fields"><Field id="email" type="email" dir="ltr" autoComplete="email" label={t(EMAIL)} defaultValue={s.email} key={s.email} /><Field id="password" type="password" dir="ltr" autoComplete="current-password" label={t(PASSWORD)} /><Note s={s} /><Go pending={pending}>{t(['ادخل', 'Sign in'])}</Go></form>;
}
export function SignUpForm({ lang }: { lang: Lang }) {
  const t = tr(lang), [s, act, pending] = useActionState(signUp, {});
  return <form action={act} className="fields"><Field id="email" type="email" dir="ltr" autoComplete="email" label={t(EMAIL)} defaultValue={s.email} key={s.email} /><Field id="password" type="password" dir="ltr" autoComplete="new-password" minLength={10} maxLength={128} label={t(PASSWORD)} hint={t(LONG)} /><Note s={s} /><Go pending={pending}>{t(['اعمل حساب', 'Create account'])}</Go></form>;
}
export function VerifyForm({ lang, email }: { lang: Lang; email: string }) {
  const t = tr(lang), [s, act, pending] = useActionState(verify, {}), [r, again, sending] = useActionState(sendCode, {});
  return <><form action={act} className="fields"><input type="hidden" name="email" value={email} /><Field id="code" label={t(CODE)} hint={t(['صالح 5 دقايق. لو مش لاقيه، بص في الرسايل غير المرغوبة.', 'Valid for 5 minutes. If you can’t find it, check your spam folder.'])} {...code} /><Note s={s} /><Go pending={pending}>{t(['أكّد', 'Confirm'])}</Go></form>
    <form action={again} className="below"><input type="hidden" name="email" value={email} /><input type="hidden" name="type" value="email-verification" /><button className="plain" disabled={sending} aria-busy={sending}>{t(['ابعت كود جديد', 'Send a new code'])}</button><Note s={r} /></form></>;
}
export function ForgotForm({ lang }: { lang: Lang }) {
  const t = tr(lang), [s, act, pending] = useActionState(sendCode, {});
  return <form action={act} className="fields"><input type="hidden" name="type" value="forget-password" /><Field id="email" type="email" dir="ltr" autoComplete="email" label={t(EMAIL)} /><Note s={s} /><Go pending={pending}>{t(['ابعت الكود', 'Send the code'])}</Go></form>;
}
export function ResetForm({ lang, email }: { lang: Lang; email: string }) {
  const t = tr(lang), [s, act, pending] = useActionState(resetPassword, {});
  return <form action={act} className="fields"><input type="hidden" name="email" value={email} /><Field id="code" label={t(CODE)} {...code} /><Field id="password" type="password" dir="ltr" autoComplete="new-password" minLength={10} maxLength={128} label={t(['كلمة السر الجديدة', 'New password'])} hint={t(LONG)} /><Note s={s} /><Go pending={pending}>{t(['غيّر كلمة السر', 'Change password'])}</Go></form>;
}
const Base = ({ lang, value }: { lang: Lang; value: string }) => <select id="base" name="base" defaultValue={value}>{CURRENCIES.map(c => <option key={c} value={c}>{tr(lang)(CURRENCY[c])}</option>)}</select>;
export function BeginForm({ lang }: { lang: Lang }) {
  const t = tr(lang), [s, act, pending] = useActionState(begin, {});
  return <form action={act} className="fields"><Field id="name" required={false} maxLength={60} autoComplete="given-name" label={t(['اسمك (اختياري)', 'Your name (optional)'])} /><div className="f"><label htmlFor="base">{t(['العملة الأساسية', 'Base currency'])}</label><Base lang={lang} value="EGP" /></div>
    <label className="agree"><input type="checkbox" name="consent" value="yes" required /><span>{t(CONSENT)}</span></label><Note s={s} /><Go pending={pending}>{t(['يلا نبدأ', 'Get started'])}</Go></form>;
}
export function SettingsForm({ lang, name, base, hide }: { lang: Lang; name: string; base: string; hide: boolean }) {
  const t = tr(lang), [s, act, pending] = useActionState(saveSettings, {});
  // Sent by hand because React empties a form after its action, which would put the old choices back.
  const send = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => act(data)); };
  return <form onSubmit={send}><div className="set"><label htmlFor="name">{t(['الاسم', 'Name'])}</label><input id="name" name="name" defaultValue={name} maxLength={60} autoComplete="given-name" /></div>
    <div className="set"><label htmlFor="base">{t(['العملة الأساسية', 'Base currency'])}</label><Base lang={lang} value={base} /></div>
    <div className="set"><div><label htmlFor="hide">{t(['إخفاء المبالغ', 'Hide amounts'])}</label><p className="s">{t(['نقط مكان الأرقام، لو حد جنبك.', 'Dots in place of amounts when someone is nearby.'])}</p></div><input id="hide" name="hide" type="checkbox" defaultChecked={hide} /></div>
    <div className="act" style={{ marginTop: 12, alignItems: 'center' }}><button className="btn p" disabled={pending} aria-busy={pending}>{t(['احفظ', 'Save'])}</button><Note s={s} /></div></form>;
}
export function PasswordForm({ lang }: { lang: Lang }) {
  const t = tr(lang), [s, act, pending] = useActionState(changePassword, {});
  return <form action={act} className="fields"><Field id="current" type="password" dir="ltr" autoComplete="current-password" label={t(['كلمة السر الحالية', 'Current password'])} /><Field id="next" type="password" dir="ltr" autoComplete="new-password" minLength={10} maxLength={128} label={t(['كلمة السر الجديدة', 'New password'])} hint={t(LONG)} /><Note s={s} /><div className="act"><button className="btn" disabled={pending} aria-busy={pending}>{t(['غيّر كلمة السر', 'Change password'])}</button></div></form>;
}
export function DeleteForm({ lang }: { lang: Lang }) {
  const t = tr(lang), [s, act, pending] = useActionState(deleteAccount, {});
  return <details className="more"><summary>{t(['امسح حسابي وكل بياناتي', 'Delete my account and all my records'])}</summary><form action={act} className="fields" style={{ paddingTop: 8 }}><p className="s">{t(['كل الأصول والمعاملات والسجل اليومي هيتمسحوا من التطبيق على طول، ومفيش رجوع. نزّل نسخة الأول لو محتاجها. النسخ الاحتياطية المشفّرة اللي اتاخدت قبل المسح بتتمسح لوحدها بعد 60 يوم.', 'Every asset, transaction and daily record is deleted from the app at once, and this can’t be undone. Download a copy first if you need one. Encrypted backups taken before that delete themselves after 60 days.'])}</p><Field id="password" type="password" dir="ltr" autoComplete="current-password" label={t(['اكتب كلمة السر للتأكيد', 'Enter your password to confirm'])} /><Note s={s} /><Go pending={pending} danger>{t(['امسح كل حاجة', 'Delete everything'])}</Go></form></details>;
}
export const Below = ({ href, lead, children }: { href: string; lead?: string; children: React.ReactNode }) => <span>{lead} <Link className="back" href={href}>{children}</Link></span>;
