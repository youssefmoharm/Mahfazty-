import 'server-only';
import type { Answer, Ask } from '@/lib/assistant';
import type { Said } from '@/lib/chat';
import type { Lang } from '@/lib/i18n';
import { answerAll } from '../assistant';
import { openBook } from '../book';
import { asPerson } from '../db';
import { addMemory, saidElsewhere } from '../store/assistant';
import { loadChat, loadMemories, openAssistant } from './keep';

/** What an answer may draw on. Everything in it belongs to one person. */
export interface World {
  lang: Lang; today: string; said: Said[]; memory: boolean; memories: string[];
  lookUp: (asks: Ask[]) => Promise<Answer[]>; past: () => Promise<Said[]>; remember: (note: string) => Promise<boolean>;
}
/** The signed-in person's own records, conversations and memories. */
export async function worldOf(chatId: string | null): Promise<World> {
  const { person: { id }, view: { lang }, today } = await openBook(), [state, memories, chat] = await Promise.all([openAssistant(id), loadMemories(id), chatId ? loadChat(id, chatId) : null]);
  return {
    lang, today, said: chat?.messages ?? [], memory: state.memory, memories: state.memory ? memories.map(m => m.note) : [], lookUp: answerAll,
    past: () => asPerson(id, q => saidElsewhere(q, chatId)),
    remember: note => asPerson(id, q => addMemory(q, id, note)),
  };
}
