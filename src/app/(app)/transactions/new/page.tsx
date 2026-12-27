import Link from 'next/link';
import { TxForm } from '@/components/tx-form';
import type { Values } from '@/lib/entry';
import { TX_TYPES } from '@/lib/types';
import { openBook } from '@/server/book';
export default async function NewTransaction({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams, { portfolio, market, view, today, f: { t } } = await openBook(), asset = portfolio.assets.find(a => a.id === q.asset), type = TX_TYPES.find(k => k === q.type && k !== 'open');
  const start: Values = { ...(type ? { type } : {}), ...(asset ? { assetId: asset.id } : {}), ...(asset?.category === 'savings' ? Object.fromEntries(['quantity', 'amount', 'date'].flatMap(k => (typeof q[k] === 'string' && /^[\d.-]{1,20}$/.test(q[k]) ? [[k, q[k]]] : []))) : {}), ...(q.for === 'zakat' && typeof q.amount === 'string' && /^\d{1,12}(\.\d\d)?$/.test(q.amount) ? { amount: q.amount, memo: t(['زكاة', 'Zakat']) } : {}) }, price = type === 'value' && !!asset, back = asset ? `/assets/${asset.id}` : '/transactions';
  return <><Link className="back" href={back}>{t(['رجوع', 'Back'])}</Link><h1 className="mb">{price ? `${t(['حدّث سعر ', 'Update the price of '])}${asset.name}` : t(['سجّل معاملة', 'Record a transaction'])}</h1><TxForm key={`${type}${asset?.id}`} {...{ portfolio, market, view, today, start, back }} lockType={price} /></>;
}
