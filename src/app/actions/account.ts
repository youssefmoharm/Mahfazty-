'use server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CONSENT, type Pair } from '@/lib/i18n';
import { CURRENCIES } from '@/lib/types';
import { auth, currentAccount, invited, profileOf, requireAccount, requirePerson } from '@/server/auth';
import { asPerson } from '@/server/db';
import { locale, remember } from '@/server/locale';

export interface FormState { error?: string; done?: string; email?: string }
const text = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').slice(0, max);
const email = (f: FormData) => text(f, 'email').trim().toLowerCase();

const MESSAGE: Record<string, Pair> = {
  INVALID_EMAIL_OR_PASSWORD: ['الإيميل أو كلمة السر غلط.', 'The email or password is wrong.'],
  INVALID_CREDENTIALS: ['الإيميل أو كلمة السر غلط.', 'The email or password is wrong.'],
  INVALID_OTP: ['الكود غلط. راجعه واكتبه تاني.', 'That code is wrong. Check it and try again.'],
  OTP_EXPIRED: ['الكود انتهى. اطلب كود جديد.', 'That code has expired. Ask for a new one.'],
  TOO_MANY_ATTEMPTS: ['محاولات كتير. اطلب كود جديد.', 'Too many attempts. Ask for a new code.'],
  PASSWORD_TOO_SHORT: ['كلمة السر لازم تكون 10 حروف على الأقل.', 'The password needs at least 10 characters.'],
  PASSWORD_COMPROMISED: ['كلمة السر دي ظهرت في تسريبات قبل كده. اختار واحدة تانية.', 'This password has appeared in known leaks. Choose another.'],
  INVALID_EMAIL: ['راجع الإيميل.', 'Check the email address.'],
};
async function explain(e: { code?: string; status?: number } | null | undefined): Promise<string> {
  const { t } = await locale(), code = (e?.code ?? '').toUpperCase();
  if (e?.status === 429) return t(['محاولات كتير. استنى شوية وجرّب تاني.', 'Too many attempts. Wait a little and try again.']);
  if (!MESSAGE[code]) console.warn('Sign-in service refused a request:', code || 'no code', e?.status);
  return t(MESSAGE[code] ?? ['حصلت مشكلة عندنا. جرّب تاني بعد شوية.', 'Something went wrong on our side. Try again shortly.']);
}
const NOT_INVITED: Pair = ['محفظتى لسه في مرحلة تجربة خاصة، والإيميل ده مش في القايمة.', 'Mahfazty is still in a private test, and this email is not on the list.'];

export async function signUp(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await locale(), to = email(f), password = String(f.get('password') ?? '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { error: t(MESSAGE.INVALID_EMAIL!), email: to };
  if (password.length < 10) return { error: t(MESSAGE.PASSWORD_TOO_SHORT!), email: to };
  if (password.length > 128) return { error: t(['كلمة السر طويلة زيادة.', 'The password is too long.']), email: to };
  if (!invited(to)) return { error: t(NOT_INVITED), email: to };
  const { error } = await auth().signUp.email({ email: to, password, name: to.split('@')[0]! });
  // The next screen looks the same whether or not the address already had an account, so nobody can probe for members.
  if (error && !/ALREADY_EXISTS/i.test(error.code ?? '')) return { error: await explain(error), email: to };
  redirect(`/verify?email=${encodeURIComponent(to)}`);
}

export async function signIn(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await locale(), to = email(f);
  if (!invited(to)) return { error: t(NOT_INVITED), email: to };
  const { data, error } = await auth().signIn.email({ email: to, password: String(f.get('password') ?? '') });
  if (error && /NOT_VERIFIED|NOT_CONFIRMED/i.test(error.code ?? '')) redirect(`/verify?email=${encodeURIComponent(to)}`);
  if (error || !data) return { error: await explain(error), email: to };
  const profile = await profileOf(data.user.id);
  if (profile) await remember({ lang: profile.lang, theme: profile.theme });
  redirect(profile ? '/overview' : '/start');
}

export async function verify(_: FormState, f: FormData): Promise<FormState> {
  const { error } = await auth().emailOtp.verifyEmail({ email: email(f), otp: text(f, 'code', 10).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/\D/g, '') });
  if (error) return { error: await explain(error) };
  redirect((await auth().getSession()).data?.user ? '/start' : '/sign-in');
}

/** Says the same thing for every address. */
export async function sendCode(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await locale(), to = email(f), type = f.get('type') === 'forget-password' ? 'forget-password' as const : 'email-verification' as const;
  if (invited(to)) {
    const { error } = await auth().emailOtp.sendVerificationOtp({ email: to, type });
    if (error?.status === 429) return { error: await explain(error), email: to };
    if (error) console.warn('A code was not sent:', error.code, error.status);
  }
  if (type === 'forget-password') redirect(`/reset-password?email=${encodeURIComponent(to)}`);
  return { done: t(['لو الإيميل ده عندنا، هيوصلك كود جديد.', 'If we know this email, a new code is on its way.']), email: to };
}

export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await locale(), password = String(f.get('password') ?? '');
  if (password.length < 10) return { error: t(MESSAGE.PASSWORD_TOO_SHORT!) };
  const { error } = await auth().emailOtp.resetPassword({ email: email(f), otp: text(f, 'code', 10).replace(/\D/g, ''), password });
  if (error) return { error: await explain(error) };
  redirect('/sign-in?reset=1');
}

export async function signOut() {
  await auth().signOut();
  redirect('/');
}

const LANGS = ['ar', 'en'], THEMES = ['dark', 'light', 'system'];
export async function setLook(f: FormData) {
  const lang = text(f, 'lang'), theme = text(f, 'theme'), x = { lang: LANGS.includes(lang) ? lang : undefined, theme: THEMES.includes(theme) ? theme : undefined };
  await remember(x);
  const account = await currentAccount();
  if (account) await asPerson(account.id, q => q('update app.profiles set language = coalesce($1, language), theme = coalesce($2, theme) where user_id = $3', [x.lang ?? null, x.theme ?? null, account.id]));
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
  await requirePerson();
  const { t } = await locale(), next = String(f.get('next') ?? '');
  if (next.length < 10) return { error: t(MESSAGE.PASSWORD_TOO_SHORT!) };
  const { error } = await auth().changePassword({ currentPassword: String(f.get('current') ?? ''), newPassword: next, revokeOtherSessions: true });
  if (error) return { error: /PASSWORD/i.test(error.code ?? '') && !MESSAGE[(error.code ?? '').toUpperCase()] ? t(['كلمة السر الحالية غلط.', 'The current password is wrong.']) : await explain(error) };
  return { done: t(['كلمة السر اتغيرت، والأجهزة التانية اتسجل خروجها.', 'Password changed, and other devices were signed out.']) };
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
