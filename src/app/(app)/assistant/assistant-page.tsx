import { MINE, loadChats, openAssistant, type Message } from '@/server/chat';
import { openBook } from '@/server/book';
import { Assistant } from '@/components/assistant';

export async function AssistantPage({ chat }: { chat: { id: string; messages: Message[] } | null }) {
  const { person, today, view: { lang } } = await openBook(), [{ ready, agreed, left }, past] = await Promise.all([openAssistant(person.id), loadChats(person.id, 4)]), others = past.filter(c => c.id !== chat?.id).slice(0, 3);
  return <Assistant key={chat?.id ?? 'new'} {...{ lang, today, ready, agreed, left, chat, others }} limit={MINE} />;
}
