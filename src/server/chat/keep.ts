import 'server-only';
import { CHAT_CONSENT, type Card } from '@/lib/chat';
import { hasModel } from '../ai/groq';
import { asPerson } from '../db';
import { addChat, addMessage, chatOf, chatsOf, countQuestion, loadAgreement, memoriesOf, touchChat } from '../store/assistant';

/** Questions a day for one person and for everyone together, and the messages one conversation can hold. */
export const MINE = 30, EVERYONE = 100, LONG = 200;

export async function openAssistant(userId: string) {
  const r = await asPerson(userId, loadAgreement);
  // Agreeing to an earlier text, about another provider, does not count for this one.
  return { ready: hasModel(), agreed: !!r && (CHAT_CONSENT as readonly string[]).includes(r.chatText), memory: r?.memory ?? true, left: Math.max(0, MINE - (r?.used ?? 0)) };
}
export const loadMemories = (userId: string) => asPerson(userId, memoriesOf);
export const loadChats = (userId: string, limit?: number) => asPerson(userId, q => chatsOf(q, limit));
export const loadChat = (userId: string, id: string) => asPerson(userId, q => chatOf(q, id));
export const count = (userId: string) => asPerson(userId, q => countQuestion(q, MINE, EVERYONE));

/** Keeps one exchange. Returns the conversation it belongs to. */
export const keep = (userId: string, chatId: string | null, fresh: string, question: string, said: string, cards: Card[]) => asPerson(userId, async q => {
  const id = chatId ?? fresh;
  if (chatId) await touchChat(q, id); else await addChat(q, userId, id, question.length > 60 ? `${question.slice(0, 59)}…` : question);
  await addMessage(q, userId, id, { role: 'user', content: question, cards: [] });
  await addMessage(q, userId, id, { role: 'assistant', content: said.slice(0, 6000), cards: cards.slice(0, 8) });
  return id;
});
