'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { followMarket, renameAsset, setDeleted, type Result } from '@/app/actions/records';
import { tr, type Lang } from '@/lib/i18n';

function useAction() {
  const router = useRouter(), [pending, start] = useTransition(), [error, setError] = useState('');
  return { pending, error, run: (f: () => Promise<Result>, then?: () => void) => start(async () => { const r = await f(); if (r.ok) { setError(''); then ? then() : router.refresh(); } else setError(Object.values(r.errors)[0] ?? ''); }), router };
}
const Problem = ({ text }: { text: string }) => (text ? <p className="err" role="alert" style={{ flexBasis: '100%' }}>{text}</p> : null);

export function DeleteTx({ id, deleted, lang }: { id: string; deleted: boolean; lang: Lang }) {
  const t = tr(lang), a = useAction(), [armed, arm] = useState(false);
  return <>{deleted ? <button className="btn p" disabled={a.pending} onClick={() => a.run(() => setDeleted(id, false))}>{t(['رجّع المعاملة', 'Restore'])}</button>
    : <button className="btn d" disabled={a.pending} onClick={() => (armed ? a.run(() => setDeleted(id, true), () => { arm(false); a.router.refresh(); }) : arm(true))}>{armed ? t(['أكّد الحذف', 'Confirm deletion']) : t(['احذف', 'Delete'])}</button>}<Problem text={a.error} /></>;
}
export function FollowMarket({ id, lang }: { id: string; lang: Lang }) {
  const t = tr(lang), a = useAction();
  return <><button className="btn" disabled={a.pending} onClick={() => a.run(() => followMarket(id))}>{t(['ارجع لسعر السوق', 'Use the market price'])}</button><Problem text={a.error} /></>;
}
export function Rename({ id, name, lang }: { id: string; name: string; lang: Lang }) {
  const t = tr(lang), a = useAction(), [open, setOpen] = useState(false), [v, setV] = useState(name);
  if (!open) return <button className="plain" onClick={() => setOpen(true)}>{t(['غيّر الاسم', 'Rename'])}</button>;
  return <form className="filters" onSubmit={e => { e.preventDefault(); a.run(() => renameAsset(id, v), () => { setOpen(false); a.router.refresh(); }); }}><input value={v} maxLength={60} aria-label={t(['الاسم', 'Name'])} onChange={e => setV(e.target.value)} autoFocus /><button className="btn p" disabled={a.pending}>{t(['احفظ', 'Save'])}</button><Problem text={a.error} /></form>;
}
