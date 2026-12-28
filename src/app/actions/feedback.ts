'use server';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { isId } from '@/lib/entry';
import { readDraft } from '@/lib/feedback';
import { deviceName } from '@/lib/two-step';
import { requirePerson } from '@/server/auth';
import { refuse, type Result } from '@/server/change';
import { addReport, requireOwner, settle, tellOwners } from '@/server/feedback';

export async function sendFeedback(x: unknown): Promise<Result> {
  const { id, email, profile: { lang } } = await requirePerson(), v = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, d = readDraft(v);
  if (!d) return refuse(lang, 'اكتب اللي حصل في كلمتين على الأقل.', 'Write a few words about what happened.');
  try {
    if (!(await addReport(id, d, deviceName((await headers()).get('user-agent') ?? ''), v.reply === true ? email : null))) return refuse(lang, 'بعت بلاغات كتير النهارده. جرّب تاني بكرة.', 'You have sent many reports today. Try again tomorrow.');
  } catch (e) {
    console.error('A report was not saved', e instanceof Error ? e.message : e);
    return refuse(lang, 'ماقدرناش نبعت. اللي كتبته لسه هنا، جرّب تاني.', 'This could not be sent. What you wrote is still here; try again.');
  }
  after(() => tellOwners(d));
  return { ok: true, id: '' };
}
export async function settleReport(id: unknown, done: unknown): Promise<Result> {
  const me = await requireOwner();
  if (!me || !isId(id)) return { ok: false, errors: { form: '—' } };
  await settle(id, done === true);
  revalidatePath('/feedback');
  return { ok: true, id };
}
