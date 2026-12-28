import Link from 'next/link';
import { locale } from '@/server/locale';
import { Empty } from '@/components/ui';
export default async function Missing() {
  const { t } = await locale();
  return <Empty page art="felucca" title={t(['الصفحة دي مش موجودة', 'This page does not exist'])} text={t(['يمكن الرابط ناقص أو قديم.', 'The link may be incomplete or old.'])}><Link className="btn p" href="/overview">{t(['ارجع لنظرة عامة', 'Go to the overview'])}</Link></Empty>;
}
