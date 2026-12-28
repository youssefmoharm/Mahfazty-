'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { savePrices } from '@/app/actions/records';
import { tr, type Lang } from '@/lib/i18n';
import { focusError } from './fields';

export interface PriceRow { id: string; name: string; unit: string; last: string; age: string; old: boolean }
/** One box for each price a person keeps by hand, and one button for all of them. */
export function PricesForm({ rows, lang }: { rows: PriceRow[]; lang: Lang }) {
  const t = tr(lang), router = useRouter(), [v, setV] = useState<Record<string, string>>({}), [errors, setErrors] = useState<Record<string, string>>({}), [done, setDone] = useState(''), [pending, start] = useTransition();
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); setDone('');
    start(async () => {
      try {
        const r = await savePrices(v);
        if (r.ok) { setErrors({}); setV({}); setDone(t(['الأسعار اتحفظت بتاريخ النهارده.', 'The prices were saved with today’s date.'])); router.refresh(); } else { setErrors(r.errors); focusError(); }
      } catch { setErrors({ form: t(['ماوصلناش للموقع. اللي كتبته لسه هنا، جرّب تاني.', 'We could not reach the app. What you typed is still here; try again.']) }); }
    });
  };
  return <form noValidate onSubmit={submit} className="priceform">{rows.map(r => <div className="f" key={r.id}>
      <label htmlFor={`p-${r.id}`}>{r.name}</label><input id={`p-${r.id}`} inputMode="decimal" autoComplete="off" maxLength={22} value={v[r.id] ?? ''} placeholder={r.last} aria-describedby={`h-${r.id}${errors[r.id] ? ` e-${r.id}` : ''}`} aria-invalid={errors[r.id] ? true : undefined} onChange={e => { setV({ ...v, [r.id]: e.target.value }); if (errors[r.id]) setErrors({ ...errors, [r.id]: '' }); }} />
      <span className="s" id={`h-${r.id}`}>{r.unit}{t(['، آخر سعر ', ', last price '])}<bdi className="n">{r.last}</bdi>{t(['، ', ', '])}<span className={r.old ? 'aged' : undefined}>{r.age}</span></span>{errors[r.id] ? <span className="err" id={`e-${r.id}`}>{errors[r.id]}</span> : null}</div>)}
    <p className="s">{t(['سيب اللي ماتغيرش فاضي. الأرقام العربي والإنجليزي بتنفع.', 'Leave the ones that did not change empty. Arabic and Latin digits both work.'])}</p>
    {errors.form ? <p className="err" role="alert">{errors.form}</p> : null}{done ? <p className="good" role="status">{done}</p> : null}
    <div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{pending ? t(['بيحفظ…', 'Saving…']) : t(['احفظ الأسعار', 'Save prices'])}</button></div></form>;
}
