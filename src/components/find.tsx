'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { tr, type Lang } from '@/lib/i18n';
import { EVERYWHERE, find } from '@/lib/places';
import { Icon } from './icons';

const OPEN = 'mahfazty-find', FIRST = ['/quick', '/markets', '/analytics', '/calendar', '/goals', '/settings'];
/** Where a question typed in the search waits until the assistant's page picks it up. It never goes into an address. */
export const QUESTION = 'mahfazty-question';

/** Opens the search from anywhere: as an icon in the top bar, or looking like a box in the menu and on the tools page. */
export function FindButton({ lang, box }: { lang: Lang; box?: boolean }) {
  const t = tr(lang), open = () => window.dispatchEvent(new Event(OPEN));
  return box ? <button type="button" className="findbox" aria-haspopup="dialog" onClick={open}><Icon n="search" size={20} /><span>{t(['دوّر أو اسأل', 'Search or ask'])}</span><kbd aria-hidden="true">/</kbd></button>
    : <button type="button" className="iconbtn phone" aria-haspopup="dialog" aria-label={t(['دوّر أو اسأل', 'Search or ask'])} onClick={open}><Icon n="search" /></button>;
}

/** One search for every page and every asset. Whatever is typed can also go to the assistant as a question. */
export function Find({ lang, assets }: { lang: Lang; assets: { id: string; name: string; kind: string }[] }) {
  const t = tr(lang), router = useRouter(), box = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null), [open, setOpen] = useState(false), [q, setQ] = useState('');
  useEffect(() => {
    const show = () => { setQ(''); setOpen(true); };
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement, typing = at.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName);
      if (document.querySelector('dialog[open]') || !((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)))) return;
      e.preventDefault(); show();
    };
    window.addEventListener(OPEN, show); window.addEventListener('keydown', key);
    return () => { window.removeEventListener(OPEN, show); window.removeEventListener('keydown', key); };
  }, []);
  useEffect(() => { if (open) { box.current!.showModal(); input.current!.focus(); } }, [open]);
  const close = () => box.current?.close(), typed = q.trim();
  const pages = typed ? find(EVERYWHERE, typed, p => ({ names: p.name, rest: `${p.tab?.join(' ') ?? ''} ${p.text.join(' ')} ${p.words ?? ''}` })).slice(0, 7) : FIRST.map(h => EVERYWHERE.find(p => p.href === h)!);
  const own = typed ? find(assets, typed, a => ({ names: [a.name], rest: a.kind })).slice(0, 5) : [];
  const ask = () => { try { sessionStorage.setItem(QUESTION, typed); } catch { /* The assistant opens with an empty box. */ } close(); router.push('/assistant'); window.dispatchEvent(new Event(QUESTION)); };
  // The arrows walk through the results, and back up to the box.
  const walk = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const stops = [input.current!, ...box.current!.querySelectorAll<HTMLElement>('.found a, .found button')], i = stops.indexOf(document.activeElement as HTMLElement); e.preventDefault(); stops[(i + (e.key === 'ArrowDown' ? 1 : -1) + stops.length) % stops.length]!.focus();
  };
  if (!open) return null;
  return <dialog ref={box} className="ask finder" aria-label={t(['دوّر أو اسأل', 'Search or ask'])} onClose={() => setOpen(false)} onKeyDown={walk} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <form className="findbar" onSubmit={e => { e.preventDefault(); box.current!.querySelector<HTMLElement>('.found a, .found button')?.click(); }}><Icon n="search" /><input ref={input} type="search" value={q} onChange={e => setQ(e.target.value)} maxLength={200} autoComplete="off" enterKeyHint="go" aria-label={t(['دوّر على صفحة أو أصل، أو اكتب سؤال', 'Find a page or an asset, or type a question'])} placeholder={t(['صفحة، أصل، أو سؤال', 'A page, an asset or a question'])} /><button type="button" className="iconbtn" aria-label={t(['اقفل', 'Close'])} onClick={close}><Icon n="close" /></button></form>
    <div className="found">
      {own.length ? <><p>{t(['أصولك', 'Your assets'])}</p>{own.map(a => <Link key={a.id} className="line" href={`/assets/${a.id}`} onClick={close}><span className="tile"><Icon n="assets" size={20} /></span><span><b dir="auto">{a.name}</b><span className="s">{a.kind}</span></span><Icon n="chevron" size={18} /></Link>)}</> : null}
      {pages.length ? <><p>{typed ? t(['صفحات', 'Pages']) : t(['ممكن تكون بتدوّر على', 'You may be looking for'])}</p>{pages.map(p => <Link key={p.href} className="line" href={p.href} onClick={close}><span className="tile"><Icon n={p.icon} size={20} /></span><span><b>{t(p.name)}</b><span className="s">{t(p.text)}</span></span><Icon n="chevron" size={18} /></Link>)}</> : null}
      {typed ? <><p>{t(['أو اسأل', 'Or ask'])}</p><button type="button" className="line" onClick={ask}><span className="tile"><Icon n="chat" size={20} /></span><span><b>{t(['اسأل المساعد', 'Ask the assistant'])}</b><span className="s" dir="auto">{typed}</span></span><Icon n="chevron" size={18} /></button></> : null}
    </div>
    <p className="sr" role="status">{typed ? t([`${own.length + pages.length} نتيجة`, `${own.length + pages.length} results`]) : ''}</p>
  </dialog>;
}
