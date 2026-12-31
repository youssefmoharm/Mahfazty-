'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Result } from '@/server/change';
import { tr, type Lang } from '@/lib/i18n';
import { Icon } from './icons';

interface Done { text: string; undo: () => Promise<Result>; /** Where to go once it is undone, when the page it was on is about to disappear. */ to?: string }
const EVENT = 'mahfazty-done', STAYS = 10_000;
/** Says what was just done, with a way to take it back. Works from any page, and survives moving to another one. */
export const offerUndo = (d: Done) => window.dispatchEvent(new CustomEvent<Done>(EVENT, { detail: d }));

export function Undo({ lang }: { lang: Lang }) {
  const t = tr(lang), router = useRouter(), [now, setNow] = useState<Done | null>(null), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [held, hold] = useState(false), seen = useRef(0);
  useEffect(() => {
    const show = (e: Event) => { seen.current++; setNote(''); setBusy(false); hold(false); setNow((e as CustomEvent<Done>).detail); };
    window.addEventListener(EVENT, show); return () => window.removeEventListener(EVENT, show);
  }, []);
  // It waits while someone points at it or reaches it with the keyboard.
  useEffect(() => { if ((!now && !note) || held || busy) return; const timer = setTimeout(() => { setNow(null); setNote(''); }, STAYS); return () => clearTimeout(timer); }, [now, note, held, busy]);
  const back = async () => {
    const { undo, to } = now!, mine = seen.current; setBusy(true); let said: string;
    try { const r = await undo(); said = r.ok ? t(['رجعت زي ما كانت.', 'It is back as it was.']) : Object.values(r.errors)[0] ?? ''; if (r.ok) { if (to) router.push(to); router.refresh(); } }
    catch { said = t(['ماوصلناش للموقع. حدّث الصفحة وجرّب تاني.', 'We could not reach the app. Reload the page and try again.']); }
    // Something newer may have been done while this one was on its way.
    if (mine === seen.current) { setNow(null); setNote(said); setBusy(false); hold(false); }
  };
  return <div role="status" className="undoplace">{now || note ? <div className="undo" onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)} onFocus={() => hold(true)} onBlur={() => hold(false)}><span>{now ? now.text : note}</span>
    {now ? <button type="button" className="undobtn" disabled={busy} aria-busy={busy} onClick={back}>{t(['تراجع', 'Undo'])}</button> : null}<button type="button" className="iconbtn" aria-label={t(['اقفل', 'Close'])} onClick={() => { setNow(null); setNote(''); }}><Icon n="close" size={18} /></button></div> : null}</div>;
}
