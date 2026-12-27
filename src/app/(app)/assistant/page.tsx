import type { Metadata } from 'next';
import Link from 'next/link';
import { Agree, Assistant, TurnOff } from '@/components/assistant';
import { openBook } from '@/server/book';
import { MINE, openAssistant } from '@/server/assistant';

export const metadata: Metadata = { title: 'المساعد' };

export default async function AssistantPage() {
  const { view: { lang }, f: { t } } = await openBook(), { ready, agreed, left } = await openAssistant();
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['المساعد', 'Assistant'])}</h1><p className="s mb">{t(['اسأل عن محفظتك. كل رقم محسوب من سجلاتك، والمساعد مش بيقول تشتري أو تبيع إيه.', 'Ask about your portfolio. Every figure is worked out from your records, and the assistant does not say what to buy or sell.'])}</p>
    <Assistant lang={lang} ready={ready} agreed={agreed} left={left} limit={MINE} />
    {ready ? agreed ? <div className="act gap"><TurnOff lang={lang} /></div> : <Agree lang={lang} /> : null}</>;
}
