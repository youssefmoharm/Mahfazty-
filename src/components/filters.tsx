'use client';
import Form from 'next/form';
import type { ReactNode } from 'react';
import { Icon } from './icons';

/** Search and filters. A choice from a list or a date applies at once; words apply with Enter or the button. */
export function Filters({ action, go, children }: { action: string; go: string; children: ReactNode }) {
  return <Form action={action} scroll={false} className="filters" onChange={e => { const x = e.target as unknown as HTMLInputElement; if (x.tagName === 'SELECT' || (x.type === 'date' && (!x.value || x.valueAsDate!.getUTCFullYear() > 1999))) e.currentTarget.requestSubmit(); }}>{children}<button className="btn" aria-label={go}><Icon n="search" size={20} /></button></Form>;
}
