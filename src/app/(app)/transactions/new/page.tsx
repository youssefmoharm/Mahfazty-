import Link from 'next/link';
import { TxForm } from '@/components/tx-form';
import type { Values } from '@/lib/entry';
import { TX_TYPES } from '@/lib/types';
import { locale } from '@/server/locale';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['سجّل معاملة', 'Record a transaction']);
export default async function NewTransaction({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams, { portfolio, market, view, today, f: { t } } = await openBook(), asset = portfolio.assets.find(a => a.id === q.asset), debt = portfolio.liabilities.find(l => l.id === q.debt), type = TX_TYPES.find(k => k === q.type && k !== 'open');
  // Links from the calendar and the savings, debt and property pages fill in what is known. The person still checks it and saves.
  const known = Object.fromEntries(['quantity', 'amount', 'fee', 'date'].flatMap(k => (typeof q[k] === 'string' && (k === 'date' ? /^\d{4}-\d\d-\d\d$/ : /^\d{1,12}(\.\d{1,6})?$/).test(q[k]) ? [[k, q[k]]] : [])));
  const start: Values = { ...(type ? { type } : {}), ...(asset ? { assetId: asset.id } : {}), ...(debt ? { liabilityId: debt.id } : {}), ...known, ...(q.for === 'zakat' && known.amount ? { memo: t(['زكاة', 'Zakat']) } : {}) };
  const price = type === 'value' && !!asset, estate = asset?.category === 'real_estate' && (type === 'dividend' || type === 'fee'), owed = type === 'repay' && !!debt, back = estate ? '/property' : owed ? `/debts/${debt.id}` : asset ? `/assets/${asset.id}` : '/transactions';
  return <><Link className="back" href={back}>{t(['رجوع', 'Back'])}</Link><h1 className="mb">{price ? `${t(['حدّث سعر ', 'Update the price of '])}${asset.name}` : estate ? `${type === 'dividend' ? t(['إيجار ', 'Rent from ']) : t(['مصاريف ', 'Cost of '])}${asset.name}` : owed ? t(['سجّل قسط', 'Record an installment']) : t(['سجّل معاملة', 'Record a transaction'])}</h1><TxForm key={`${type}${asset?.id}${debt?.id}`} {...{ portfolio, market, view, today, start, back }} lockType={price || estate || owed} flat={(await locale()).flat} /></>;
}
