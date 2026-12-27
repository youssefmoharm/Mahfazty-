import Link from 'next/link';
import { locale } from '@/server/locale';
export default async function NotFound() {
  const { t } = await locale();
  return <div className="in door"><h1>{t(['الصفحة دي مش موجودة', 'This page does not exist'])}</h1><p className="s mb">{t(['يمكن الرابط ناقص أو قديم.', 'The link may be incomplete or old.'])}</p><Link className="btn p" href="/">{t(['الصفحة الرئيسية', 'Home'])}</Link></div>;
}
