import type { Metadata } from 'next';
import { AssistantPage } from '@/components/assistant-page';

export const metadata: Metadata = { title: 'المساعد' };
export default function NewChat() { return <AssistantPage chat={null} />; }
