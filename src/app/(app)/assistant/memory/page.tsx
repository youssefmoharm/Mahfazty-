import Link from 'next/link';
import { MemoryRow, MemorySwitch, Sure } from '@/components/assistant';
import { dateText, tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { loadMemories, openAssistant } from '@/server/chat';
import { titled } from '@/server/title';

export const generateMetadata = titled(['اللي فاكره عنك', 'What it remembers']);
export default async function MemoryPage() {
  const { id, profile: { lang } } = await requirePerson(), t = tr(lang), [list, { ready, agreed, memory }] = await Promise.all([loadMemories(id), openAssistant(id)]);
  return <><Link className="back" href="/assistant">{t(['المساعد', 'Assistant'])}</Link><h1>{t(['اللي المساعد فاكره عنك', 'What the assistant remembers'])}</h1><p className="s mb">{t(['حاجات ثابتة قلتها له، زي أهدافك وخططك. أرصدتك وأسعارك مش بتتحفظ هنا، وبيحسبها من جديد كل مرة.', 'Lasting things you told it, such as goals and plans. Balances and prices are not kept here; it works them out fresh each time.'])}</p>
    {ready && agreed ? <div className="mb"><MemorySwitch on={memory} lang={lang} /></div> : null}
    <section className="card">{list.length ? list.map(m => <MemoryRow key={m.id} id={m.id} note={m.note} date={dateText(m.date, lang)} lang={lang} />) : <p className="s">{t(['لسه مش فاكر حاجة. قوله مثلًا: «افتكر إني بجمّع لمقدم شقة».', 'Nothing yet. Tell it, for example: “Remember that I am saving for a down payment.”'])}</p>}</section>
    <div className="act gap">{list.length ? <Sure lang={lang} what="memories" name={t(['انسى كل حاجة', 'Forget everything'])} sure={t(['أكّد', 'Confirm'])} /> : null}{ready && agreed ? <Sure lang={lang} what="stop" name={t(['اسحب موافقتي على الشات', 'Withdraw my consent to chat'])} sure={t(['أكّد، ووقّف الشات', 'Confirm and stop the chat'])} /> : null}</div></>;
}
