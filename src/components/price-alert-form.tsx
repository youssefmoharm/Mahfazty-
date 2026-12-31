'use client';
import { useState } from 'react';
import { addPriceAlert, deletePriceAlert } from '@/app/actions/tools';
import { tr, type Lang } from '@/lib/i18n';
import { FOLLOW, pounds } from '@/lib/price-alerts';
import { Problem, useAction } from './buttons';
import { Input, Select } from './fields';
import { Bad, useForm } from './savings-forms';

export function PriceAlertForm({ lang, today, now, mail }: { lang: Lang; today: string; now: Record<string, string>; mail: string | null }) {
  const [id, setId] = useState(() => crypto.randomUUID()), [byMail, setByMail] = useState(!!mail);
  const { t, router, v, kit, errors, pending, send } = useForm(lang, { what: 'gold-875', price: '' }, today), current = now[v.what!];
  return <form noValidate onSubmit={e => { e.preventDefault(); send(() => addPriceAlert({ ...v, mail: byMail ? 'yes' : 'no' }, id), () => { setId(crypto.randomUUID()); kit.set('price', ''); router.refresh(); }); }}>
    <div className="fields two"><Select k="what" kit={kit} label={['سعر إيه؟', 'Which price?']} options={FOLLOW.filter(x => now[x.k]).map(x => [x.k, t(x.name)])} />
      <Input k="price" kit={kit} label={v.what?.includes('-') ? ['بلّغني لما الجرام يوصل (بالجنيه)', 'Tell me when a gram reaches (pounds)'] : ['بلّغني لما يوصل (بالجنيه)', 'Tell me when it reaches (pounds)']} hint={current ? t([`السعر دلوقتي ${pounds(current)}`, `Now ${pounds(current)}`]) : undefined} /></div>
    {mail ? <label className="agree"><input type="checkbox" checked={byMail} onChange={e => setByMail(e.target.checked)} /><span>{t(['ابعتولي إيميل كمان على ', 'Email me too, at '])}<bdi>{mail}</bdi></span></label> : null}
    <Bad errors={errors} /><div className="act"><button className="btn p" disabled={pending} aria-busy={pending}>{t(['أضف التنبيه', 'Add the alert'])}</button></div></form>;
}
export function DeletePriceAlert({ id, lang, name }: { id: string; lang: Lang; name: string }) {
  const t = tr(lang), a = useAction(lang);
  return <><button className="btn t" disabled={a.pending} aria-busy={a.pending} aria-label={t([`امسح تنبيه ${name}`, `Delete the ${name} alert`])} onClick={() => a.run(() => deletePriceAlert(id))}>{t(['امسح', 'Delete'])}</button><Problem text={a.error} /></>;
}
