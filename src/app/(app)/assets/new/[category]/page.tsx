import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AssetForm } from '@/components/asset-form';
import { CATEGORY } from '@/lib/i18n';
import { CATEGORIES } from '@/lib/types';
import { openBook } from '@/server/book';
export default async function AddAsset({ params }: { params: Promise<{ category: string }> }) {
  const { category: c } = await params, category = CATEGORIES.find(k => k === c);
  if (!category) notFound();
  const { portfolio, market, view, today, f: { t } } = await openBook();
  return <><Link className="back" href="/assets/new">{t(['غيّر النوع', 'Change type'])}</Link><h1 className="mb">{t(['أضف: ', 'Add: '])}{t(CATEGORY[category])}</h1><AssetForm {...{ category, portfolio, market, view, today }} /></>;
}
