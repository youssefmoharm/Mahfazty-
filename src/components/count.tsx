'use client';
import { useLayoutEffect, useRef } from 'react';

const LAST = 'mahfazty-counted', TIME = 700;
/** Counts up, or down, to a figure from the one this tab showed before. The text itself is always the true figure: the moving
 *  digits are painted over it, so a screen reader, a copy and a slow device never get a number on its way. */
export function Count({ children }: { children: string }) {
  const at = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = at.current!, to = /^−?[\d,]+$/.test(children) ? Number(children.replace(/,/g, '').replace('−', '-')) : null;
    if (to === null) return;
    let from = 0; try { from = Number(sessionStorage.getItem(LAST) ?? 0) || 0; sessionStorage.setItem(LAST, String(to)); } catch { /* Counts from zero. */ }
    if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0; const start = performance.now(), paint = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / TIME)), v = Math.round(from + (to - from) * (1 - (1 - p) ** 3));
      if (p < 1) { el.dataset.now = `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('en-US')}`; frame = requestAnimationFrame(paint); } else delete el.dataset.now;
    };
    paint(start); return () => { cancelAnimationFrame(frame); delete el.dataset.now; };
  }, [children]);
  return <span ref={at} className="n count">{children}</span>;
}
