import Link from 'next/link';
import { Sure } from '@/components/assistant';
import { Empty } from '@/components/ui';
import { dateText, tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { loadChats } from '@/server/chat';
import { titled } from '@/server/title';

export const generateMetadata = titled(['محادثاتك', 'Your conversations']);
export default async function Chats() {
  const { id, profile: { lang } } = await requirePerson(), t = tr(lang), list = await loadChats(id);
  return <><Link className="back" href="/assistant">{t(['المساعد', 'Assistant'])}</Link><h1 className="mb">{t(['محادثاتك', 'Your conversations'])}</h1>
    {list.length ? <><section className="card">{list.map(c => <div className="alert" key={c.id} style={{ '--c': 'var(--information)' } as React.CSSProperties}><div><b><Link href={`/assistant/${c.id}`}><bdi>{c.title}</bdi></Link></b><p className="s">{dateText(c.date, lang)}</p></div><Sure lang={lang} what="chat" id={c.id} name={t(['امسح', 'Delete'])} sure={t(['أكّد المسح', 'Confirm'])} /></div>)}</section>
      <div className="act gap"><Sure lang={lang} what="chats" name={t(['امسح كل المحادثات', 'Delete all conversations'])} sure={t(['أكّد مسحها كلها', 'Confirm: delete all'])} /></div></> : <Empty art="tea" title={t(['لسه مفيش محادثات', 'No conversations yet'])} text={t(['أول محادثة ليك مع المساعد هتتحفظ هنا.', 'Your first conversation with the assistant will be kept here.'])} />}
    <p className="s gap">{t(['محادثاتك محفوظة في محفظتى ومحدش غيرك بيشوفها، حتى اللي بتشارك معاهم أصولك. النسخ الاحتياطية المشفّرة بتحتفظ باللي مسحته لحد ما تتجدد.', 'Your conversations are kept in Mahfazty and only you can see them, not even people you share assets with. Encrypted backups keep what you delete until they are renewed.'])}</p></>;
}
