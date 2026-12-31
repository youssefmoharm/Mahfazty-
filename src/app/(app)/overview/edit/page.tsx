import Link from 'next/link';
import { HomeEditor } from '@/components/home-editor';
import { readHome } from '@/lib/home';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { titled } from '@/server/title';

export const generateMetadata = titled(['رتّب صفحتك', 'Arrange your page']);
export default async function Arrange() {
  const { profile: { lang, home } } = await requirePerson(), t = tr(lang);
  return <><Link className="back" href="/overview">{t(['الرئيسية', 'Home'])}</Link><h1>{t(['رتّب صفحتك الرئيسية', 'Arrange your home page'])}</h1><p className="s mb">{t(['اختار الكروت اللي تهمك ورتّبها. صافي ثروتك دايمًا في الأول. على الكمبيوتر الكروت بتتقسم على عمودين.', 'Choose the cards you care about and put them in order. Your net worth always comes first. On a computer the cards share two columns.'])}</p>
    <div className="narrow"><HomeEditor start={readHome(home)} lang={lang} /></div></>;
}
