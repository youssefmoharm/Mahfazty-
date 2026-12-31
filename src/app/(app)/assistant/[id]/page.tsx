import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AssistantPage } from '@/app/(app)/assistant/assistant-page';
import { isId } from '@/lib/entry';
import { requirePerson } from '@/server/auth';
import { loadChat } from '@/server/chat';

export const metadata: Metadata = { title: 'المساعد' };
export default async function SavedChat({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, person = await requirePerson(), chat = isId(id) ? await loadChat(person.id, id) : null;
  if (!chat) notFound();
  return <AssistantPage chat={{ id, messages: chat.messages }} />;
}
