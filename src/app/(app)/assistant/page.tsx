import type { Metadata } from 'next';
import { AssistantPage } from '@/app/(app)/assistant/assistant-page';

export const metadata: Metadata = { title: 'المساعد' };
export default function NewChat() { return <AssistantPage chat={null} />; }
