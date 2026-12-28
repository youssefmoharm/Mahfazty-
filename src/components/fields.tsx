'use client';
import type { ReactNode } from 'react';
import type { Errors, Values } from '@/lib/entry';
import type { Pair, T } from '@/lib/i18n';

export interface FieldKit { v: Values; set: (k: string, value: string) => void; errors: Errors; t: T; today: string }
interface Extra { hint?: ReactNode; full?: boolean }

const described = (k: string, kit: FieldKit, hint?: ReactNode) => [kit.errors[k] ? `e-${k}` : '', hint ? `h-${k}` : ''].filter(Boolean).join(' ') || undefined;
function Box({ k, label, kit, hint, full, children }: { k: string; label: Pair; kit: FieldKit; children: ReactNode } & Extra) {
  return <div className={`f${full ? ' full' : ''}`}><label htmlFor={`f-${k}`}>{kit.t(label)}</label>{children}{hint ? <span className="s" id={`h-${k}`}>{hint}</span> : null}{kit.errors[k] ? <span className="err" id={`e-${k}`}>{kit.errors[k]}</span> : null}</div>;
}
export function Input({ k, label, kit, kind = 'decimal', hint, full }: { k: string; label: Pair; kit: FieldKit; /** `day` may be in the future; `date` may not. */ kind?: 'decimal' | 'text' | 'date' | 'day' } & Extra) {
  return (
    <Box {...{ k, label, kit, hint, full }}>
      <input id={`f-${k}`} name={k} type={kind === 'date' || kind === 'day' ? 'date' : 'text'} max={kind === 'date' ? kit.today : undefined} inputMode={kind === 'decimal' ? 'decimal' : undefined} autoComplete="off"
        maxLength={kind === 'date' || kind === 'day' ? undefined : kind === 'decimal' ? 22 : k === 'memo' ? 200 : 60} value={kit.v[k] ?? ''} onChange={e => kit.set(k, e.target.value)} aria-invalid={kit.errors[k] ? true : undefined} aria-describedby={described(k, kit, hint)} />
    </Box>
  );
}
export function Select({ k, label, kit, options, hint, full }: { k: string; label: Pair; kit: FieldKit; options: [string, string][] } & Extra) {
  return (
    <Box {...{ k, label, kit, hint, full }}>
      <select id={`f-${k}`} name={k} value={kit.v[k] ?? ''} onChange={e => kit.set(k, e.target.value)} aria-invalid={kit.errors[k] ? true : undefined} aria-describedby={described(k, kit, hint)}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
    </Box>
  );
}
export function Pick({ k, label, kit, options }: { k: string; label: Pair; kit: FieldKit; options: [string, string][] }) {
  return <fieldset className="full"><legend>{kit.t(label)}</legend><div className="pick">{options.map(([v, n]) => <button key={v} type="button" aria-pressed={kit.v[k] === v} onClick={() => kit.set(k, v)}>{n}</button>)}</div>{kit.errors[k] ? <span className="err">{kit.errors[k]}</span> : null}</fieldset>;
}
export const Line = ({ k, t, children }: { k: Pair; t: T; children: ReactNode }) => <><dt>{t(k)}</dt><dd>{children}</dd></>;
/** Puts the keyboard on the first field that needs fixing. */
export const focusError = () => requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid=true], .err')?.focus());
