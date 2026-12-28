import Link from 'next/link';
import { MINE, loadChats, openAssistant, type Message } from '@/server/chat';
import { openBook } from '@/server/book';
import { Agree, Assistant } from './assistant';

export async function AssistantPage({ chat }: { chat: { id: string; messages: Message[] } | null }) {
  const { person, today, view: { lang }, f: { t } } = await openBook(), [{ ready, agreed, left }, past] = await Promise.all([openAssistant(person.id), loadChats(person.id, 4)]), others = past.filter(c => c.id !== chat?.id).slice(0, 3);
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><div className="hero"><div><h1>{t(['المساعد', 'Assistant'])}</h1><p className="s">{t(['اتكلم معاه عن محفظتك. الأرقام محسوبة من سجلاتك، ومش بيقولك تشتري أو تبيع إيه.', 'Talk about your portfolio. Figures are worked out from your records, and it does not tell you what to buy or sell.'])}</p></div>
    <div className="act"><Link className="btn t" href="/assistant/chats">{t(['محادثاتك', 'Conversations'])}</Link><Link className="btn t" href="/assistant/memory">{t(['اللي فاكره عنك', 'What it remembers'])}</Link></div></div>
    {ready && !agreed ? <Agree lang={lang} /> : null}{ready ? null : <div className="note mb"><span>{t(['الكلام الحر مع المساعد هيشتغل قريب. الأسئلة الجاهزة شغالة دلوقتي.', 'Free conversation is coming soon. The ready questions work now.'])}</span></div>}
    {!chat && others.length ? <section className="mb"><p className="s">{t(['كمّل من مكان ما وقفت:', 'Pick up where you left off:'])}</p><div className="chips">{others.map(c => <Link key={c.id} className="btn t" href={`/assistant/${c.id}`}><bdi>{c.title}</bdi></Link>)}</div></section> : null}
    <Assistant key={chat?.id ?? 'new'} {...{ lang, today, ready, agreed, left, chat }} limit={MINE} /></>;
}
