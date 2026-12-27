'use server';
import { revalidatePath } from 'next/cache';
import { CONSENT, READY, type Answer } from '@/lib/assistant';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { EVERYONE, MINE, answerAll, canAsk, understand } from '@/server/assistant';
import type { Result } from '@/server/change';
import { asPerson } from '@/server/db';

export type Reply = { ok: true; answers: Answer[]; say: string | null; counted: boolean } | { ok: false; error: string; counted: boolean };

export async function agreeAssistant(yes: boolean): Promise<Result> {
  const { id, profile } = await requirePerson();
  await asPerson(id, q => (yes ? q('insert into app.assistant (user_id, agreed_text) values ($1, $2) on conflict do nothing', [id, tr(profile.lang)(CONSENT)]) : q('delete from app.assistant')));
  revalidatePath('/assistant'); return { ok: true, id };
}
/** A question from the list. No model takes part. */
export async function askReady(key: string): Promise<Reply> {
  await requirePerson(); const ask = READY.find(r => r[0] === key)?.[2];
  return { ok: true, answers: ask ? await answerAll([ask]) : [], say: null, counted: false };
}
export async function askFreely(raw: string): Promise<Reply> {
  const { id, profile } = await requirePerson(), t = tr(profile.lang), question = typeof raw === 'string' ? raw.trim() : '', no = (ar: string, en: string, counted = false): Reply => ({ ok: false, error: t([ar, en]), counted });
  if (!canAsk()) return no('الكتابة الحرة لسه مش شغالة. جرّب الأسئلة الجاهزة.', 'Typing a question does not work yet. Try the ready ones.');
  if (question.length < 2 || question.length > 300) return no('اكتب سؤال لحد 300 حرف.', 'Write a question of up to 300 characters.');
  const state = await asPerson(id, async q => ((await q('select 1 from app.assistant')).rowCount ? (await q<{ ok: boolean }>('select app.count_question($1, $2) as ok', [MINE, EVERYONE])).rows[0]!.ok : null));
  if (state === null) return no('لازم توافق الأول.', 'You need to agree first.');
  if (!state) return no('خلصت أسئلة النهارده المجانية. الأسئلة الجاهزة لسه شغالة، وتقدر تكتب تاني بكرة.', 'Today’s free questions are used up. The ready ones still work, and you can type again tomorrow.');
  try {
    const plan = await understand(question);
    if (!plan || (!plan.asks.length && !plan.say)) return no('مافهمتش السؤال ده. أقدر أجاوب عن أصولك وأرباحك والأسعار والديون والزكاة والأهداف.', 'I did not understand that. I can answer about your assets, gains, prices, debts, zakat and goals.', true);
    return { ok: true, answers: await answerAll(plan.asks), say: plan.say, counted: true };
  } catch (e) {
    // The question itself is never logged.
    console.error('The assistant did not answer:', e instanceof Error ? e.message : 'unknown');
    return no('المساعد مش بيرد دلوقتي. جرّب كمان شوية، أو استخدم الأسئلة الجاهزة.', 'The assistant is not answering right now. Try again later, or use the ready questions.', true);
  }
}
