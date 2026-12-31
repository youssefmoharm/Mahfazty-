import Link from 'next/link';
import { Categories } from '@/components/categories';
import { requirePerson } from '@/server/auth';
import { tr } from '@/lib/i18n';
import { titled } from '@/server/title';

export const generateMetadata = titled(['أضف أصل', 'Add an asset']);
export default async function NewAsset() {
  const t = tr((await requirePerson()).profile.lang);
  return <><Link className="back" href="/assets">{t(['كل الأصول', 'All assets'])}</Link><h1>{t(['عايز تضيف إيه؟', 'What do you want to add?'])}</h1><p className="s mb">{t(['ابدأ بأقل تفاصيل، وكمّل الباقي في أي وقت.', 'Start with the least detail. The rest can wait.'])}</p><Categories t={t} /></>;
}
