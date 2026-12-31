'use client';
import { useState } from 'react';
import { saveHome } from '@/app/actions/home';
import { CARDS, START, writeHome, type CardKey, type Slot } from '@/lib/home';
import { tr, type Lang } from '@/lib/i18n';
import { Problem, useAction } from './buttons';
import { Icon } from './icons';

/** Buttons and not dragging, so it works the same with a finger, a mouse or a keyboard. */
export function HomeEditor({ start, lang }: { start: Slot[]; lang: Lang }) {
  const t = tr(lang), a = useAction(lang), [slots, setSlots] = useState(start), [said, say] = useState('');
  const show = (key: CardKey) => setSlots(slots.map(s => (s.key === key ? { ...s, on: !s.on } : s)));
  const move = (i: number, by: -1 | 1) => {
    const next = [...slots], [x] = next.splice(i, 1); next.splice(i + by, 0, x!); setSlots(next);
    say(t([`${CARDS[x!.key].name[0]}: رقم ${i + by + 1} من ${next.length}`, `${CARDS[x!.key].name[1]}: ${i + by + 1} of ${next.length}`]));
    // At either end the button just pressed is switched off, so the keyboard goes to the other one.
    const end = by < 0 ? i + by === 0 : i + by === next.length - 1;
    if (end) requestAnimationFrame(() => document.getElementById(`${by < 0 ? 'down' : 'up'}-${x!.key}`)?.focus());
  };
  const done = () => { a.router.push('/overview'); a.router.refresh(); };
  return <section className="card"><ol className="arrange">{slots.map((s, i) => <li key={s.key} className={s.on ? undefined : 'off'}>
      <label><input type="checkbox" checked={s.on} onChange={() => show(s.key)} /><span><b>{t(CARDS[s.key].name)}</b><span className="s">{t(CARDS[s.key].text)}</span></span></label>
      <span className="moves">{([[-1, 'up', ['لفوق', 'up']], [1, 'down', ['لتحت', 'down']]] as const).map(([by, way, name]) => <button key={way} id={`${way}-${s.key}`} type="button" className={`iconbtn go${way}`} disabled={by < 0 ? i === 0 : i === slots.length - 1} onClick={() => move(i, by)} aria-label={t([`حرّك «${CARDS[s.key].name[0]}» ${name[0]}`, `Move “${CARDS[s.key].name[1]}” ${name[1]}`])}><Icon n="send" /></button>)}</span></li>)}</ol>
    <p className="sr" role="status">{said}</p>
    <div className="act gap"><button type="button" className="btn p" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => saveHome(writeHome(slots)), done)}>{a.pending ? t(['بيحفظ…', 'Saving…']) : t(['احفظ', 'Save'])}</button><button type="button" className="btn" disabled={a.pending} aria-busy={a.pending} onClick={() => { setSlots(START); a.run(() => saveHome(null), done); }}>{t(['ارجع للترتيب الأصلي', 'Back to the original order'])}</button><Problem text={a.error} /></div></section>;
}
