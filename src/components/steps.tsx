'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { setLook } from '@/app/actions/account';
import type { Errors } from '@/lib/entry';
import { tr, type Lang, type Pair } from '@/lib/i18n';
import { focusError } from './fields';

export interface Question { key: string; title: Pair; hint?: Pair; /** The answers it asks for, to know which mistakes belong to it. */ keys: string[]; node: React.ReactNode }

/** Which way someone likes their forms, kept on this device. */
export function useFlat(start: boolean) {
  const [flat, set] = useState(start), [, go] = useTransition();
  return [flat, (x: boolean) => { set(x); const f = new FormData(); f.set('forms', x ? 'all' : 'steps'); go(() => setLook(f)); }] as const;
}
export function FormMode({ lang, flat, set }: { lang: Lang; flat: boolean; set: (x: boolean) => void }) {
  const t = tr(lang);
  return <p className="formmode"><button type="button" className="plain" onClick={() => set(!flat)}>{flat ? t(['سؤال سؤال', 'One question at a time']) : t(['كل الأسئلة في صفحة واحدة', 'All questions on one page'])}</button></p>;
}

/** One question at a time, then everything together to check and save. `errors` are the mistakes in the answers as they stand now. */
export function useSteps(list: Question[], errors: Errors, show: (e: Errors) => void) {
  const [at, setAt] = useState(0), title = useRef<HTMLHeadingElement>(null), moved = useRef(false), last = list.length, step = Math.min(at, last);
  // Someone using a keyboard or a screen reader lands on the new question, and its first box is one step away.
  useEffect(() => { if (moved.current) { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView({ block: 'nearest' }); } }, [step]);
  const go = (n: number) => { moved.current = true; setAt(Math.max(0, n)); };
  /** Opens the question a mistake belongs to. */
  const open = (e: Errors) => { const i = list.findIndex(q => q.keys.some(k => e[k])); show(e); if (i >= 0) go(i); focusError(); };
  const next = () => {
    const mine = Object.fromEntries(Object.entries(errors).filter(([k]) => list[step]!.keys.includes(k)));
    if (Object.keys(mine).length) { show(mine); focusError(); } else { show({}); go(step + 1); }
  };
  return { step, last, done: step === last, title, go, open, next };
}
export function Steps({ lang, list, s, review }: { lang: Lang; list: Question[]; s: ReturnType<typeof useSteps>; review: React.ReactNode }) {
  const t = tr(lang), q = list[s.step], n = list.length + 1;
  return <><div className="stepcount"><span className="s">{t([`${s.step + 1} من ${n}`, `${s.step + 1} of ${n}`])}</span><div className="meter" aria-hidden="true"><i style={{ width: `${((s.step + 1) / n) * 100}%` }} /></div></div>
    <div className="question" key={s.step}><h2 ref={s.title} tabIndex={-1}>{t(q ? q.title : ['راجع واحفظ', 'Check and save'])}</h2>{q?.hint ? <p className="s">{t(q.hint)}</p> : null}
      {q ? <div className="fields">{q.node}</div> : review}</div></>;
}
export function StepButtons({ lang, s }: { lang: Lang; s: ReturnType<typeof useSteps> }) {
  const t = tr(lang);
  return s.done ? null : <div className="act gap"><button className="btn p">{t(['التالي', 'Next'])}</button>{s.step ? <button type="button" className="btn" onClick={() => s.go(s.step - 1)}>{t(['رجوع', 'Back'])}</button> : null}</div>;
}
