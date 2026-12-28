'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { tr, type Lang } from '@/lib/i18n';
import type { Why as Reason } from '@/lib/why';
import { Icon } from './icons';

/** A figure that opens its own explanation: the sum, the prices behind it, and how old they are. */
export function Why({ why, lang, children }: { why: Reason; lang: Lang; children: ReactNode }) {
  const t = tr(lang), [open, setOpen] = useState(false);
  return <><button type="button" className="why" aria-haspopup="dialog" title={t(['اتحسب إزاي؟', 'How was this calculated?'])} onClick={() => setOpen(true)}>{children}<span className="sr"> {t(['اتحسب إزاي؟', 'How was this calculated?'])}</span></button>
    {open ? createPortal(<Answer why={why} lang={lang} close={() => setOpen(false)} />, document.body) : null}</>;
}
function Answer({ why, lang, close }: { why: Reason; lang: Lang; close: () => void }) {
  const t = tr(lang), box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current!.showModal(); }, []);
  return <dialog ref={box} className="ask" aria-labelledby="why" onClose={close} onClick={e => { if (e.target === e.currentTarget) box.current!.close(); }}>
    <div className="ghead"><h2 id="why">{t(['اتحسب إزاي؟', 'How was this calculated?'])}</h2><button type="button" className="iconbtn" aria-label={t(['اقفل', 'Close'])} onClick={() => box.current!.close()}><Icon n="close" /></button></div>
    <h3>{why.title}</h3><p>{why.text}</p>
    <dl className="whysum">{why.sum.map(([k, v], i) => <div key={`${k}${i}`}><dt>{k}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
    {why.prices.length ? <><h3>{t(['الأسعار المستخدمة', 'Prices used'])}</h3><ul className="whyprices">{why.prices.map(p => <li key={p.name}><b>{p.name}</b><b><bdi>{p.price}</bdi></b><span className="s">{t(['المصدر: ', 'Source: '])}<bdi>{p.source}</bdi></span><span className="s">{t(['اتحدّث: ', 'Updated: '])}<bdi>{p.when}</bdi></span></li>)}</ul></> : null}
    {why.notes.map(n => <p className="s" key={n}>{n}</p>)}
  </dialog>;
}
