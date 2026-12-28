'use server';
import { revalidatePath } from 'next/cache';
import { READY, type Answer } from '@/lib/assistant';
import { CHAT_CONSENT } from '@/lib/chat';
import { isId } from '@/lib/entry';
import { QUICK_CONSENT } from '@/lib/quick';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { answerAll } from '@/server/assistant';
import { refuse, type Result } from '@/server/change';
import { asPerson, type Query } from '@/server/db';
import { agreeToChat, agreeToQuick, changeMemory, endChat, endQuick, removeChat, removeChats, removeMemories, removeMemory, setMemory as keepMemory } from '@/server/store/assistant';

async function mine(work: (q: Query, id: string) => Promise<unknown>): Promise<Result> {
  const { id } = await requirePerson(); await asPerson(id, q => work(q, id)); revalidatePath('/assistant', 'layout'); return { ok: true, id };
}
export async function agreeAssistant(): Promise<Result> {
  const { profile } = await requirePerson();
  return mine((q, id) => agreeToChat(q, id, tr(profile.lang)(CHAT_CONSENT)));
}
export async function agreeQuick(): Promise<Result> {
  const { profile } = await requirePerson(), r = await mine((q, id) => agreeToQuick(q, id, tr(profile.lang)(QUICK_CONSENT))); revalidatePath('/quick'); return r;
}
export async function stopQuick(): Promise<Result> { const r = await mine(endQuick); revalidatePath('/quick'); return r; }
/** Stops sending anything to the provider. Saved conversations stay until the person deletes them. */
export const stopAssistant = async (): Promise<Result> => mine(endChat);
export const setMemory = async (on: boolean): Promise<Result> => mine(q => keepMemory(q, on === true));
export async function editMemory(memory: string, note: string): Promise<Result> {
  const { profile } = await requirePerson(), text = typeof note === 'string' ? note.trim() : '';
  if (!isId(memory) || !text || text.length > 300) return refuse(profile.lang, 'اكتب جملة لحد 300 حرف.', 'Write a sentence of up to 300 characters.');
  return mine(q => changeMemory(q, memory, text));
}
export const forget = async (memory: string | null): Promise<Result> => mine(q => (memory === null ? removeMemories(q) : isId(memory) ? removeMemory(q, memory) : Promise.resolve()));
export const deleteChat = async (chat: string | null): Promise<Result> => mine(q => (chat === null ? removeChats(q) : isId(chat) ? removeChat(q, chat) : Promise.resolve()));

/** A question from the list. No model takes part, and nothing is kept. */
export async function askReady(key: string): Promise<Answer[]> {
  await requirePerson(); const ask = READY.find(r => r[0] === key)?.[2];
  return ask ? answerAll([ask]) : [];
}
