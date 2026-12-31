import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AssetForm } from '@/components/asset-form';
import { CertificateForm, CircleForm } from '@/components/savings-forms';
import { CATEGORY } from '@/lib/i18n';
import { CATEGORIES } from '@/lib/types';
import { locale } from '@/server/locale';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['أضف أصل', 'Add an asset']);
export default async function AddAsset({ params, searchParams }: { params: Promise<{ category: string }>; searchParams: Promise<{ kind?: string }> }) {
  const { category: c } = await params, category = CATEGORIES.find(k => k === c);
  if (!category) notFound();
  // Money lent to someone has its own page, with who has it and when it comes back.
  if (category === 'lent') redirect('/owed#new');
  const book = await openBook(), { portfolio, market, view, today, totals, f: { t } } = book;
  if (category === 'savings') {
    const circle = (await searchParams).kind === 'circle', accounts = totals.holdings.filter(h => h.asset.category === 'cash').map(h => ({ id: h.asset.id, name: h.asset.name, currency: h.asset.currency }));
    return <><Link className="back" href="/assets/new">{t(['غيّر النوع', 'Change type'])}</Link><h1 className="mb">{circle ? t(['أضف جمعية', 'Add a savings circle']) : t(['أضف شهادة ادخار', 'Add a bank certificate'])}</h1>
      <div className="ranges mb"><Link className="pill" href="/assets/new/savings" aria-current={circle ? undefined : 'true'}>{t(['شهادة ادخار', 'Bank certificate'])}</Link><Link className="pill" href="/assets/new/savings?kind=circle" aria-current={circle ? 'true' : undefined}>{t(['جمعية', 'Savings circle'])}</Link></div>
      {circle ? <CircleForm view={view} today={today} /> : <CertificateForm accounts={accounts} view={view} today={today} />}</>;
  }
  return <><Link className="back" href="/assets/new">{t(['غيّر النوع', 'Change type'])}</Link><h1 className="mb">{t(['أضف: ', 'Add: '])}{t(CATEGORY[category])}</h1><AssetForm {...{ category, portfolio, market, view, today }} flat={(await locale()).flat} /></>;
}
