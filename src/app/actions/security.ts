'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { tr, type Lang, type Pair } from '@/lib/i18n';
import { auth, profileOf, requirePerson, waitingAccount } from '@/server/auth';
import { endSessions } from '@/server/devices';
import { finishSetup, freshCodes, letIn, turnOff, type Answer } from '@/server/two-step';

export interface CodeState { error?: string; codes?: string[]; done?: string }
const digits = (f: FormData) => String(f.get('code') ?? '').slice(0, 40).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632));
const REFUSED: Record<Exclude<Answer, 'ok'>, Pair> = {
  wrong: ['الكود غلط أو وقته خلص. اكتب الكود اللي ظاهر دلوقتي.', 'That code is wrong or has expired. Enter the one showing now.'],
  locked: ['محاولات غلط كتير. استنى نص ساعة وجرّب تاني.', 'Too many wrong tries. Wait half an hour and try again.'],
};
const no = (a: Answer, lang: Lang): CodeState => ({ error: a === 'ok' ? undefined : tr(lang)(REFUSED[a]) });

/** The step after the password. */
export async function secondStep(_: CodeState, f: FormData): Promise<CodeState> {
  const me = await waitingAccount();
  if (!me) redirect('/overview');
  const answer = await letIn(me.id, me.session, digits(f));
  if (answer !== 'ok') return no(answer, (await profileOf(me.id))?.lang ?? 'ar');
  redirect('/overview');
}
export async function confirmSetup(_: CodeState, f: FormData): Promise<CodeState> {
  const me = await requirePerson(), r = await finishSetup(me.id, me.session, digits(f));
  return r.answer === 'ok' ? { codes: r.codes } : no(r.answer, me.profile.lang);
}
export async function renewCodes(_: CodeState, f: FormData): Promise<CodeState> {
  const me = await requirePerson(), r = await freshCodes(me.id, digits(f));
  return r.answer === 'ok' ? { codes: r.codes } : no(r.answer, me.profile.lang);
}
export async function stopTwoStep(_: CodeState, f: FormData): Promise<CodeState> {
  const me = await requirePerson(), answer = await turnOff(me.id, digits(f));
  if (answer !== 'ok') return no(answer, me.profile.lang);
  revalidatePath('/settings', 'layout');
  return { done: 'off' };
}
/** Signs out one other device, or all of them. */
export async function signOutDevices(_: CodeState, f: FormData): Promise<CodeState> {
  const me = await requirePerson(), t = tr(me.profile.lang);
  if (!(await endSessions(me, String(f.get('which') ?? '').slice(0, 100)))) return { error: t(['ماقدرناش نوصل لخدمة الدخول. جرّب تاني بعد شوية.', 'The sign-in service did not answer. Try again shortly.']) };
  revalidatePath('/settings', 'layout');
  return { done: t(['اتسجل خروجه.', 'Signed out.']) };
}
export async function leave() {
  await auth().signOut();
  redirect('/sign-in');
}
