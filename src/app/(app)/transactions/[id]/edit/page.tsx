import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TxForm } from '@/components/tx-form';
import { TYPE } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['عدّل المعاملة', 'Edit the transaction']);
export default async function EditTransaction({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { portfolio, market, view, today, f: { t } } = await openBook(), x = portfolio.transactions.find(y => y.id === id && !y.deletedAt), back = `/transactions/${id}`;
  if (!x) notFound();
  return <><Link className="back" href={back}>{t(['رجوع', 'Back'])}</Link><h1 className="mb">{t(['عدّل: ', 'Edit: '])}{t(TYPE[x.type])}</h1><TxForm {...{ portfolio, market, view, today, back }} start={{}} editing={x} /></>;
}
