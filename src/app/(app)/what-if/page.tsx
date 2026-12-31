import Link from 'next/link';
import { Empty } from '@/components/ui';
import { WhatIf } from '@/components/what-if';
import { partsOf } from '@/lib/what-if';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['ماذا لو؟', 'What if?']);
export default async function Imagine() {
  const { totals, portfolio, market, view, f: { t } } = await openBook(), parts = partsOf(totals, portfolio, market);
  return <><h1>{t(['ماذا لو؟', 'What if?'])}</h1><p className="s mb">{t(['حرّك الأسعار وشوف تأثيرها على صافي ثروتك. مفيش حاجة هنا بتتحفظ أو بتغيّر سجلاتك.', 'Move prices and see the effect on your net worth. Nothing here is saved or changes your records.'])}</p>
    {parts.length ? <WhatIf parts={parts} view={view} /> : <Empty art="felucca" title={t(['لسه مفيش أصول', 'No assets yet'])} text={t(['ضيف أصولك الأول عشان نجرّب عليها.', 'Add your assets first to try things on them.'])}><Link className="btn p" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link></Empty>}</>;
}
