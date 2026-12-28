'use client';
import Link from 'next/link';
import { useRef } from 'react';
import { setDeleted } from '@/app/actions/records';
import { tr, type Lang } from '@/lib/i18n';
import { Problem, useAction } from './buttons';
import { Icon } from './icons';
import { offerUndo } from './undo';

/** A row that slides aside to show what can be done with it. With a mouse the same buttons appear on the row, and the keyboard reaches them after it. */
export function SwipeTx({ id, name, lang, children }: { id: string; name: string; lang: Lang; children: React.ReactNode }) {
  const t = tr(lang), a = useAction(lang), row = useRef<HTMLDivElement>(null);
  const remove = () => a.run(() => setDeleted(id, true), () => { row.current?.scrollTo({ left: 0 }); offerUndo({ text: t(['المعاملة اتحذفت.', 'Transaction deleted.']), undo: () => setDeleted(id, false) }); a.router.refresh(); });
  return <><div ref={row} className="swipe">{children}<div className="swipeacts"><Link href={`/transactions/${id}/edit`} aria-label={t([`عدّل: ${name}`, `Edit: ${name}`])}><Icon n="pencil" size={20} /><span aria-hidden="true">{t(['عدّل', 'Edit'])}</span></Link><button type="button" className="red" disabled={a.pending} aria-busy={a.pending} onClick={remove} aria-label={t([`احذف: ${name}`, `Delete: ${name}`])}><Icon n="trash" size={20} /><span aria-hidden="true">{t(['احذف', 'Delete'])}</span></button></div></div><Problem text={a.error} /></>;
}
/** An asset's row leads to recording on it. Clearing an asset cannot be undone, so that stays on its own page behind a question. */
export function SwipeAsset({ id, name, cash, pound, lang, children }: { id: string; name: string; cash: boolean; pound: boolean; lang: Lang; children: React.ReactNode }) {
  const t = tr(lang);
  return <div className="swipe">{children}<div className="swipeacts"><Link href={`/transactions/new?asset=${id}&type=${cash ? 'deposit' : 'buy'}`} aria-label={t([`سجّل على ${name}`, `Record on ${name}`])}><Icon n="plus" size={20} /><span aria-hidden="true">{t(['سجّل', 'Record'])}</span></Link>
    <Link href={pound ? `/transactions/new?asset=${id}&type=withdraw` : `/transactions/new?type=value&asset=${id}`} aria-label={pound ? t([`اسحب من ${name}`, `Withdraw from ${name}`]) : t([`حدّث سعر ${name}`, `Update the price of ${name}`])}><Icon n={pound ? 'moves' : 'refresh'} size={20} /><span aria-hidden="true">{pound ? t(['اسحب', 'Withdraw']) : t(['السعر', 'Price'])}</span></Link></div></div>;
}
