'use client';
import { useRouter } from 'next/navigation';
import { Fragment, useState, useTransition } from 'react';
import { clearAssets, followMarket, renameAsset, setDeleted, type Result } from '@/app/actions/records';
import { CLEAR_WORD, isClearWord, tr, type Lang } from '@/lib/i18n';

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
export function ClearAssets({ lang, assets, transactions, days, debts }: { lang: Lang; assets: number; transactions: number; days: number; debts: number }) {
  const t = tr(lang), a = useAction(), [word, setWord] = useState(''), [all, setAll] = useState(false);
  const list = [[t(['الأصول', 'Assets']), assets], [t(['معاملاتها، حتى المحذوفة، وتعديلاتها', 'Their transactions, deleted ones included, and edits']), transactions], [t(['أيام السجل والرسم البياني لثروتك', 'Days of net worth history and its chart']), days]] as const;
  return <details className="more" id="clear"><summary>{t(['امسح كل أصولي وابدأ من جديد', 'Clear all my assets and start over'])}</summary>
    <form className="fields" style={{ paddingTop: 8, paddingBottom: 14 }} onSubmit={e => { e.preventDefault(); if (isClearWord(word)) a.run(() => clearAssets(word, all), () => a.router.push('/assets')); }}>
      <p>{t(['ده اللي هيتمسح، ومفيش رجوع:', 'This is what will be deleted. It can’t be undone:'])}</p>
      <dl>{list.map(([k, n]) => <Fragment key={k}><dt>{k}</dt><dd className="n">{n}</dd></Fragment>)}</dl>
      {debts ? <label className="agree"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} /><span>{t([`امسح الالتزامات كمان (${debts}). لو سبتها، المتبقي عليك هيفضل زي ما هو.`, `Clear my liabilities too (${debts}). If you leave them, what you owe stays the same.`])}</span></label> : null}
      <p className="s">{t(['حسابك وإعداداتك مش هيتغيروا. نزّل نسخة الأول لو محتاجها. النسخة للرجوع ليها بس، ومش بترجّع البيانات للتطبيق.', 'Your account and settings stay. Download a copy first if you need one. It is for your own reference and can’t be loaded back into the app.'])}</p>
      <div className="act"><a className="btn" href="/api/export" download>{t(['نزّل نسخة الأول', 'Download a copy first'])}</a></div>
      <div className="f"><label htmlFor="clear-word">{t([`اكتب «${CLEAR_WORD[0]}» للتأكيد`, `Type “${CLEAR_WORD[1]}” to confirm`])}</label><input id="clear-word" value={word} autoComplete="off" maxLength={20} onChange={e => setWord(e.target.value)} /></div>
      <Problem text={a.error} />
      <div className="act"><button className="btn d" disabled={a.pending || !isClearWord(word)}>{t(a.pending ? ['بيتمسح…', 'Clearing…'] : ['امسح كل أصولي', 'Clear all my assets'])}</button></div>
    </form></details>;
}
