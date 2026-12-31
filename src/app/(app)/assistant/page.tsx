import { AssistantPage } from '@/app/(app)/assistant/assistant-page';
import { titled } from '@/server/title';

export const generateMetadata = titled(['المساعد', 'Assistant']);
export default function NewChat() { return <AssistantPage chat={null} />; }
