'use client';
import { useRouter } from 'next/navigation';
import { Fragment, useRef, useState, useTransition } from 'react';
import { undoImport } from '@/app/actions/import';
import { clearAsset, clearAssets, followMarket, renameAsset, setDeleted } from '@/app/actions/records';
import type { Result } from '@/server/change';
import { tr, type Lang } from '@/lib/i18n';
import { Icon } from './icons';

export function useAction(lang: Lang) {
  const router = useRouter(), [pending, start] = useTransition(), [error, setError] = useState('');
  return { pending, error, run: (f: () => Promise<Result>, then?: () => void) => start(async () => {
    let r: Result;
    // The request itself can fail: no connection, or a page left open since before an update of the app.
    try { r = await f(); } catch { setError(tr(lang)(['ماوصلناش للموقع. حدّث الصفحة وجرّب تاني.', 'We could not reach the app. Reload the page and try again.'])); return; }
    if (r.ok) { setError(''); then ? then() : router.refresh(); } else setError(Object.values(r.errors)[0] ?? '');
  }), router };
}
export const Problem = ({ text }: { text: string }) => (text ? <p className="err" role="alert" style={{ flexBasis: '100%' }}>{text}</p> : null);

export function DeleteTx({ id, deleted, lang }: { id: string; deleted: boolean; lang: Lang }) {
  const t = tr(lang), a = useAction(lang), [armed, arm] = useState(false);
  return <>{deleted ? <button className="btn p" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => setDeleted(id, false))}>{t(['رجّع المعاملة', 'Restore'])}</button>
    : <button className="btn d" disabled={a.pending} aria-busy={a.pending} onClick={() => (armed ? a.run(() => setDeleted(id, true), () => { arm(false); a.router.refresh(); }) : arm(true))}>{armed ? t(['أكّد الحذف', 'Confirm deletion']) : t(['احذف', 'Delete'])}</button>}<Problem text={a.error} /></>;
}
export function FollowMarket({ id, lang }: { id: string; lang: Lang }) {
  const t = tr(lang), a = useAction(lang);
  return <><button className="btn" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => followMarket(id))}>{t(['ارجع لسعر السوق', 'Use the market price'])}</button><Problem text={a.error} /></>;
}
export function Rename({ id, name, lang }: { id: string; name: string; lang: Lang }) {
  const t = tr(lang), a = useAction(lang), [open, setOpen] = useState(false), [v, setV] = useState(name);
  if (!open) return <button className="plain rename" onClick={() => setOpen(true)}>{t(['غيّر الاسم', 'Rename'])}</button>;
  return <form className="filters" onSubmit={e => { e.preventDefault(); a.run(() => renameAsset(id, v), () => { setOpen(false); a.router.refresh(); }); }}><input value={v} maxLength={60} aria-label={t(['الاسم', 'Name'])} onChange={e => setV(e.target.value)} autoFocus /><button className="btn p" disabled={a.pending} aria-busy={a.pending}>{t(['احفظ', 'Save'])}</button><Problem text={a.error} /></form>;
}

/** A question that opens over the page. Nothing is deleted until the red button inside it is pressed. */
function Ask({ lang, open, title, go, done, action, small, children }: { lang: Lang; open: string; title: string; go: string; done: string; action: () => Promise<Result>; small?: boolean; children: React.ReactNode }) {
  const t = tr(lang), a = useAction(lang), box = useRef<HTMLDialogElement>(null);
  return <><button type="button" className={`btn d${small ? ' t' : ''}`} onClick={() => box.current!.showModal()}><Icon n="trash" size={18} />{open}</button>
    <dialog ref={box} className="ask" aria-label={title} onCancel={e => { if (a.pending) e.preventDefault(); }}>
      <h2>{title}</h2><div className="stack">{children}</div><Problem text={a.error} />
      <div className="act"><button type="button" className="btn d full" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(action, () => { box.current?.close(); a.router.push(done); a.router.refresh(); })}>{a.pending ? t(['بيتمسح…', 'Clearing…']) : go}</button><button type="button" className="btn full" disabled={a.pending} aria-busy={a.pending} onClick={() => box.current!.close()} autoFocus>{t(['لأ، سيبه', 'Keep it'])}</button></div>
    </dialog></>;
}
const Copy = ({ lang }: { lang: Lang }) => <p className="s">{tr(lang)(['مفيش رجوع بعد المسح. لو محتاج نسخة للاحتفاظ بيها: ', 'This can’t be undone. If you want a copy to keep: '])}<a href="/api/export" download style={{ textDecoration: 'underline' }}>{tr(lang)(['نزّل نسخة', 'download one'])}</a>.</p>;

export function ClearAssets({ lang, assets, transactions, days, debts, small }: { lang: Lang; assets: number; transactions: number; days: number; debts: number; small?: boolean }) {
  const t = tr(lang), [all, setAll] = useState(false);
  const list = [[t(['الأصول', 'Assets']), assets], [t(['معاملاتها، حتى المحذوفة', 'Their transactions, deleted ones included']), transactions], [t(['أيام سجل صافي ثروتك', 'Days of net worth history']), days]] as const;
  return <Ask lang={lang} small={small} open={t(['امسح كل الأصول', 'Clear all assets'])} title={t(['تمسح كل أصولك وتبدأ من جديد؟', 'Clear all your assets and start over?'])} go={t(['أيوه، امسح كل أصولي', 'Yes, clear all my assets'])} done="/assets" action={() => clearAssets(all)}>
    <p>{t(['ده اللي هيتمسح:', 'This is what will be deleted:'])}</p>
    <dl>{list.map(([k, n]) => <Fragment key={k}><dt>{k}</dt><dd className="n">{n}</dd></Fragment>)}</dl>
    {debts ? <label className="agree"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} /><span>{t([`امسح الالتزامات كمان (${debts}). لو سبتها، المتبقي عليك هيفضل زي ما هو.`, `Clear my liabilities too (${debts}). If you leave them, what you owe stays the same.`])}</span></label> : null}
    <p className="s">{t(['حسابك وإعداداتك مش هيتغيروا.', 'Your account and settings stay.'])}</p><Copy lang={lang} />
  </Ask>;
}
export function UndoImport({ lang, id, assets, later }: { lang: Lang; id: string; assets: number; later: number }) {
  const t = tr(lang);
  return <Ask lang={lang} small open={t(['الغي الاستيراد', 'Undo'])} title={t(['تلغي الاستيراد ده؟', 'Undo this import?'])} go={t(['أيوه، امسح اللي جه منه', 'Yes, delete what it added'])} done="/import" action={() => undoImport(id)}>
    <p>{t([`الأصول اللي جت منه ولسه موجودة هتتمسح نهائي (${assets}). باقي أصولك مش هتتغير.`, `The assets it added that are still here are deleted for good (${assets}). Your other assets don’t change.`])}</p>
    {later ? <p>{t([`فيه معاملات اتسجلت على الأصول دي بعد الاستيراد (${later})، وهتتمسح معاها.`, `Transactions recorded on these assets since then (${later}) are deleted with them.`])}</p> : null}<Copy lang={lang} />
  </Ask>;
}
export function ClearAsset({ lang, id, name, transactions, linked, small }: { lang: Lang; id: string; name: string; transactions: number; linked: number; small?: boolean }) {
  const t = tr(lang);
  return <Ask lang={lang} small={small} open={t(['امسح الأصل ده', 'Clear this asset'])} title={t([`تمسح «${name}»؟`, `Clear “${name}”?`])} go={t(['أيوه، امسحه', 'Yes, clear it'])} done="/assets" action={() => clearAsset(id)}>
    <p>{t([`الأصل هيتمسح نهائي، ومعاه معاملاته كلها (${transactions}). مش هيتحسب كأنك بعته، وفلوسه مش هتنزل في أي حساب.`, `The asset is deleted for good, with all its transactions (${transactions}). It does not count as a sale, and no money moves to any account.`])}</p>
    {linked ? <p>{t([`فيه ${linked} من معاملات أصولك أو التزاماتك التانية مرتبطة بيه. دي هتفضل، وأرصدتها مش هتتغير، بس فلوسها هتتسجل من برّه محفظتك أو ليها.`, `${linked} transactions of your other assets or liabilities are linked to it. They stay and their balances don’t change, but their money will count as coming from, or going, outside your portfolio.`])}</p> : null}
    <p className="s">{t(['سجل صافي ثروتك في الأيام اللي فاتت هيفضل زي ما هو.', 'Your net worth history for past days stays as it was.'])}</p><Copy lang={lang} />
  </Ask>;
}
