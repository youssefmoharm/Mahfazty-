import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CertificateForm, CircleForm } from '@/components/savings-forms';
import { certificateState } from '@/lib/savings';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['عدّل الأصل', 'Edit the asset']);
export default async function EditPlan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { plans, portfolio, view, today, f: { t } } = await openBook(), c = plans.certificates.find(x => x.assetId === id), g = plans.circles.find(x => x.assetId === id);
  if (!c && !g) notFound();
  return <><Link className="back" href={`/assets/${id}`}>{t(['رجوع', 'Back'])}</Link><h1 className="mb">{t(['عدّل: ', 'Edit: '])}{portfolio.assets.find(a => a.id === id)?.name}</h1>
    {c ? <CertificateForm accounts={[]} view={view} today={today} editing={c} principal={certificateState(c, portfolio, today).principal.toFixed()} /> : <CircleForm view={view} today={today} editing={g!} />}</>;
}
