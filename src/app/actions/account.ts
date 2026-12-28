'use server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CONSENT, type Pair } from '@/lib/i18n';
import { CURRENCIES } from '@/lib/types';
import { auth, currentAccount, mayEnter, profileOf, requireAccount, requirePerson } from '@/server/auth';
import { asPerson } from '@/server/db';
import { endSessions } from '@/server/devices';
import { locale, remember } from '@/server/locale';

export interface FormState { error?: string; done?: string; email?: string }
const text = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').slice(0, max);
/** The code as Latin digits, whichever keyboard it was typed on. */
const codeOf = (f: FormData) => text(f, 'code', 20).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/\D/g, '');
const email = (f: FormData) => text(f, 'email').trim().toLowerCase();

const SHORT: Pair = ['كلمة السر لازم تكون 10 حروف على الأقل.', 'The password needs at least 10 characters.'], CHECK_EMAIL: Pair = ['راجع الإيميل.', 'Check the email address.'];
interface Refusal { code?: string; message?: string; status?: number }
/** The SDK replaces many of the service's codes with broader ones and keeps the wording, so both are looked at. */
const says = (e: Refusal | null | undefined, what: RegExp) => what.test(`${e?.code ?? ''} ${e?.message ?? ''}`.replace(/_/g, ' '));
const REASONS: [RegExp, Pair][] = [
  [/too many attempts/i, ['محاولات كتير. اطلب كود جديد.', 'Too many attempts. Ask for a new code.']],
  [/otp expired/i, ['الكود انتهى. اطلب كود جديد.', 'That code has expired. Ask for a new one.']],
  [/invalid otp/i, ['الكود غلط. راجعه واكتبه تاني.', 'That code is wrong. Check it and try again.']],
  [/compromised|breach/i, ['كلمة السر دي ظهرت في تسريبات قبل كده. اختار واحدة تانية.', 'This password has appeared in known leaks. Choose another.']],
  [/weak password|password too short/i, SHORT],
  [/invalid credentials|invalid (email or )?password/i, ['الإيميل أو كلمة السر غلط.', 'The email or password is wrong.']],
  [/invalid email|email address invalid/i, CHECK_EMAIL],
];
async function explain(e: Refusal | null | undefined): Promise<string> {
  const { t } = await locale(), reason = REASONS.find(([what]) => says(e, what));
  if (e?.status === 429) return t(['محاولات كتير. استنى شوية وجرّب تاني.', 'Too many attempts. Wait a little and try again.']);
  if (!reason) console.warn('Sign-in service refused a request:', e?.code || 'no code', e?.status);
  return t(reason?.[1] ?? ['حصلت مشكلة عندنا. جرّب تاني بعد شوية.', 'Something went wrong on our side. Try again shortly.']);
}
const NOT_INVITED: Pair = ['محفظتى لسه في مرحلة تجربة خاصة، والإيميل ده مش في القايمة.', 'Mahfazty is still in a private test, and this email is not on the list.'];

export async function signUp(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await locale(), to = email(f), password = String(f.get('password') ?? '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { error: t(CHECK_EMAIL), email: to };
  if (password.length < 10) return { error: t(SHORT), email: to };
  if (password.length > 128) return { error: t(['كلمة السر طويلة زيادة.', 'The password is too long.']), email: to };
  if (!(await mayEnter(to))) return { error: t(NOT_INVITED), email: to };
  const { error } = await auth().signUp.email({ email: to, password, name: to.split('@')[0]! });
  // The next screen looks the same whether or not the address already had an account, so nobody can probe for members.
  if (error && !says(error, /already exists/i)) return { error: await explain(error), email: to };
  redirect(`/verify?email=${encodeURIComponent(to)}`);
}

export async function signIn(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await locale(), to = email(f);
  if (!(await mayEnter(to))) return { error: t(NOT_INVITED), email: to };
  const { data, error } = await auth().signIn.email({ email: to, password: String(f.get('password') ?? '') });
  if (says(error, /not (verified|confirmed)/i)) redirect(`/verify?email=${encodeURIComponent(to)}`);
  if (error || !data) return { error: await explain(error), email: to };
  const profile = await profileOf(data.user.id);
  if (profile) await remember({ lang: profile.lang, theme: profile.theme });
  redirect(profile ? '/overview' : '/start');
}

export async function verify(_: FormState, f: FormData): Promise<FormState> {
  const { data, error } = await auth().emailOtp.verifyEmail({ email: email(f), otp: codeOf(f) });
  if (error) return { error: await explain(error) };
  // A token means the code also signed them in. The new session is only readable from the next request on.
  redirect(data && 'token' in data && data.token ? '/start' : '/sign-in');
}

/** Says the same thing for every address. */
export async function sendCode(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await locale(), to = email(f), type = f.get('type') === 'forget-password' ? 'forget-password' as const : 'email-verification' as const;
  if (await mayEnter(to)) {
    const { error } = await auth().emailOtp.sendVerificationOtp({ email: to, type });
    if (error?.status === 429) return { error: await explain(error), email: to };
    if (error) console.warn('A code was not sent:', error.code, error.status);
  }
  if (type === 'forget-password') redirect(`/reset-password?email=${encodeURIComponent(to)}`);
  return { done: t(['لو الإيميل ده عندنا، هيوصلك كود جديد.', 'If we know this email, a new code is on its way.']), email: to };
}

export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await locale(), password = String(f.get('password') ?? '');
  if (password.length < 10) return { error: t(SHORT) };
  const { error } = await auth().emailOtp.resetPassword({ email: email(f), otp: codeOf(f), password });
  if (error) return { error: await explain(error) };
  redirect('/sign-in?reset=1');
}

export async function signOut() {
  await auth().signOut();
  redirect('/');
}

const LANGS = ['ar', 'en'], THEMES = ['dark', 'light', 'system'];
export async function setLook(f: FormData) {
  const lang = text(f, 'lang'), theme = text(f, 'theme'), hide = { on: true, off: false }[text(f, 'hide')] ?? null, x = { lang: LANGS.includes(lang) ? lang : undefined, theme: THEMES.includes(theme) ? theme : undefined }, one = (k: string, ...of: string[]) => of.find(v => v === text(f, k));
  await remember({ ...x, comfort: one('comfort', 'on', 'off'), forms: one('forms', 'all', 'steps') });
  const account = await currentAccount();
  if (account) await asPerson(account.id, q => q('update app.profiles set language = coalesce($1, language), theme = coalesce($2, theme), hide_amounts = coalesce($3, hide_amounts) where user_id = $4', [x.lang ?? null, x.theme ?? null, hide, account.id]));
  revalidatePath('/', 'layout');
}

export async function begin(_: FormState, f: FormData): Promise<FormState> {
  const account = await requireAccount(), { t, lang, theme } = await locale();
  if (f.get('consent') !== 'yes') return { error: t(['محتاجين موافقتك عشان نقدر نحفظ بياناتك.', 'We need your agreement before we can store your records.']) };
  const base = CURRENCIES.find(c => c === f.get('base')) ?? 'EGP';
  // The wording stored is the wording shown on this screen.
  await asPerson(account.id, q => q('insert into app.profiles (user_id, display_name, language, theme, base_currency, consent_text) values ($1, $2, $3, $4, $5, $6) on conflict do nothing',
    [account.id, text(f, 'name', 60).trim(), lang, theme ?? 'dark', base, t(CONSENT)]));
  redirect('/overview');
}

export async function saveSettings(_: FormState, f: FormData): Promise<FormState> {
  const { id } = await requirePerson(), { t } = await locale(), base = CURRENCIES.find(c => c === f.get('base')) ?? 'EGP';
  await asPerson(id, q => q('update app.profiles set display_name = $1, base_currency = $2, hide_amounts = $3 where user_id = $4', [text(f, 'name', 60).trim(), base, f.get('hide') === 'on', id]));
  revalidatePath('/', 'layout');
  return { done: t(['اتحفظ.', 'Saved.']) };
}

export async function changePassword(_: FormState, f: FormData): Promise<FormState> {
  const me = await requirePerson();
  const { t } = await locale(), next = String(f.get('next') ?? '');
  if (next.length < 10) return { error: t(SHORT) };
  // Asking the service to end the others would end this session too and start a new one, which would ask for the second code again.
  const { error } = await auth().changePassword({ currentPassword: String(f.get('current') ?? ''), newPassword: next, revokeOtherSessions: false });
  if (error) return { error: says(error, /invalid credentials|invalid password/i) ? t(['كلمة السر الحالية غلط.', 'The current password is wrong.']) : await explain(error) };
  const out = await endSessions(me, 'others').catch(e => { console.error('Other devices were not signed out', e instanceof Error ? e.message : e); return false; });
  return { done: out ? t(['كلمة السر اتغيرت، والأجهزة التانية اتسجل خروجها.', 'Password changed, and other devices were signed out.']) : t(['كلمة السر اتغيرت، بس ماقدرناش نخرّج الأجهزة التانية. خرّجها من صفحة أمان الحساب.', 'Password changed, but we could not sign out your other devices. Sign them out from the account security page.']) };
}

/** Deletes every record first, then the sign-in account. Asks for the password again, because it cannot be undone. */
export async function deleteAccount(_: FormState, f: FormData): Promise<FormState> {
  const person = await requirePerson(), { t } = await locale(), password = String(f.get('password') ?? '');
  const check = await auth().signIn.email({ email: person.email, password });
  if (check.error) return { error: await explain(check.error) };
  await asPerson(person.id, q => q('delete from app.profiles where user_id = $1', [person.id]));
  const { error } = await auth().deleteUser({ password });
  if (error) console.error('Records were deleted but the sign-in account was not:', error.code, error.status);
  await auth().signOut();
  const c = await cookies(); c.delete('theme');
  redirect(error ? '/goodbye?account=kept' : '/goodbye');
}
