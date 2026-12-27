'use client';
import { useState } from 'react';
import { formatter, readNumber, type View } from '@/lib/format';
import { tr, type Pair } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { STILL, imagine, sale, type Moves, type Part, type Reason } from '@/lib/what-if';
import { Line } from './fields';
import { Gain, Num } from './ui';

const SLIDES: [keyof Moves & Reason, Pair, (p: Part) => boolean][] = [
  ['gold', ['الدهب', 'Gold'], p => p.category === 'gold'], ['silver', ['الفضة', 'Silver'], p => p.category === 'silver'], ['dollar', ['الدولار والعملات', 'Dollar and currencies'], p => p.currency !== 'EGP' || p.category === 'gold' || p.category === 'silver'],
  ['property', ['العقارات', 'Property'], p => p.category === 'real_estate'], ['shares', ['الأسهم والصناديق', 'Shares and funds'], p => p.category === 'stocks' || p.category === 'funds'],
];
const NAME: Record<Reason, Pair> = { ...(Object.fromEntries(SLIDES.map(([k, n]) => [k, n])) as Record<Exclude<Reason, 'saving'>, Pair>), saving: ['التوفير', 'Saving'] };
export function WhatIf({ parts, view }: { parts: Part[]; view: View }) {
  const t = tr(view.lang), f = formatter(view), [m, setM] = useState<Moves>(STILL), [monthly, setMonthly] = useState(''), r = imagine(parts, m), slides = SLIDES.filter(([, , has]) => parts.some(has)), metal = parts.some(p => p.category === 'gold' || p.category === 'silver');
  return <div className="cards"><section className="card"><h2>{t(['لو حصل إيه؟', 'What if…'])}</h2>
      {slides.map(([k, name]) => <div className="slide" key={k}><label htmlFor={`w-${k}`}>{t(name)}</label><output htmlFor={`w-${k}`} className="n">{m[k] > 0 ? '+' : m[k] < 0 ? '−' : ''}{Math.abs(m[k])}%</output><input id={`w-${k}`} type="range" min={-50} max={100} step={5} value={m[k]} onChange={e => setM({ ...m, [k]: Number(e.target.value) })} /></div>)}
      {metal ? <label className="agree"><input type="checkbox" checked={m.linked} onChange={e => setM({ ...m, linked: e.target.checked })} /><span>{t(['الدهب والفضة سعرهم بالدولار، فحرّكهم معاه.', 'Gold and silver are priced in dollars, so move them with it.'])}</span></label> : null}
      <div className="fields two gap"><div className="f"><label htmlFor="w-monthly">{t(['لو وفّرت كل شهر', 'If you save each month'])}</label><input id="w-monthly" inputMode="decimal" maxLength={14} value={monthly} onChange={e => { setMonthly(e.target.value); setM({ ...m, monthly: readNumber(e.target.value) ?? '0' }); }} /><span className="s">{t(['بالجنيه', 'In pounds'])}</span></div>
        <div className="f"><label htmlFor="w-months">{t(['لمدة', 'For'])}</label><select id="w-months" value={m.months} onChange={e => setM({ ...m, months: Number(e.target.value) })}>{[6, 12, 24, 36, 60, 120].map(n => <option key={n} value={n}>{n < 12 ? t(['6 شهور', '6 months']) : n === 12 ? t(['سنة', '1 year']) : n === 24 ? t(['سنتين', '2 years']) : t([`${n / 12} سنين`, `${n / 12} years`])}</option>)}</select></div></div>
      <div className="act"><button type="button" className="btn" onClick={() => { setM(STILL); setMonthly(''); }}>{t(['ابدأ من الأول', 'Start over'])}</button></div></section>
    <section className="card" aria-live="polite"><div className="head"><h2>{t(['صافي ثروتك هيبقى', 'Your net worth would be'])}</h2><span className="s">{t(['افتراض', 'What if'])}</span></div><p className="total n"><bdi>{f.whole(r.after)} {f.unit}</bdi></p><dl><Line t={t} k={['النهارده', 'Today']}><Num>{f.whole(r.before)}</Num></Line><Line t={t} k={['الفرق', 'Difference']}><Gain g={r.after.minus(r.before)} of={r.before.gt(0) ? r.before : null} f={f} /></Line>{r.changes.map(([k, x]) => <Line key={k} t={t} k={NAME[k]}><Gain g={x} f={f} /></Line>)}</dl>
      <p className="s" style={{ marginTop: 10 }}>{t(['ده حساب على أصولك زي ما هي النهارده، مش توقع للأسعار. التوفير محسوب من غير أي عائد.', 'This is arithmetic on what you own today, not a forecast of prices. Saving is counted without any return.'])}</p></section></div>;
}

export function SellGold({ view, grams, price, costPerGram, purity }: { view: View; grams: string; price: string; costPerGram: string | null; purity: string }) {
  const t = tr(view.lang), f = formatter(view), [g, setG] = useState(grams), [kind, setKind] = useState<'percent' | 'gram'>('percent'), [cut, setCut] = useState(''), own = readNumber(g), amount = readNumber(cut) ?? '0', over = !!own && new D(own).gt(grams);
  const r = own && !over ? sale({ grams: new D(own), price: new D(price), costPerGram: costPerGram === null ? null : new D(costPerGram) }, { kind, amount: new D(amount) }) : null;
  return <div className="cards"><section className="card"><h2>{t(['بيانات البيع', 'The sale'])}</h2><div className="fields two">
      <div className="f"><label htmlFor="s-grams">{t(['هتبيع كام جرام', 'Grams to sell'])}</label><input id="s-grams" inputMode="decimal" maxLength={12} value={g} onChange={e => setG(e.target.value)} aria-invalid={over || undefined} />{over ? <span className="err">{t(['ده أكتر من اللي معاك.', 'That is more than you hold.'])}</span> : null}</div>
      <div className="f"><label htmlFor="s-kind">{t(['خصم المحل بيتحسب', 'The shop’s cut is'])}</label><select id="s-kind" value={kind} onChange={e => setKind(e.target.value as 'percent')}><option value="percent">{t(['نسبة %', 'A percentage'])}</option><option value="gram">{t(['جنيه في الجرام', 'Pounds a gram'])}</option></select></div>
      <div className="f full"><label htmlFor="s-cut">{t(['المحل هيخصم كام', 'How much the shop takes off'])}</label><input id="s-cut" inputMode="decimal" maxLength={10} value={cut} placeholder="0" onChange={e => setCut(e.target.value)} /><span className="s">{t(['بيختلف من محل لمحل، وبين السبايك والمشغولات. اسأل المحل واكتب رقمه.', 'It differs between shops, and between bars and jewellery. Ask the shop and enter its figure.'])}</span></div></div></section>
    <section className="card" aria-live="polite"><div className="head"><h2>{t(['هتاخد في إيدك', 'You would get'])}</h2><span className="s">{t(['تقدير', 'Estimate'])}</span></div>{r ? <><p className="total n"><bdi>{f.whole(r.gets)} {f.unit}</bdi></p><dl>
        <Line t={t} k={['قيمة المعدن بسعر النهارده', 'Metal at today’s price']}><Num>{f.whole(r.metal)}</Num></Line><Line t={t} k={['خصم المحل', 'The shop’s cut']}><Num>{f.whole(r.cut)}</Num></Line>{r.paid ? <><Line t={t} k={['اللي دفعته فيهم، بالمصنعية', 'What you paid, making charge included']}><Num>{f.whole(r.paid)}</Num></Line><Line t={t} k={['المكسب أو الخسارة', 'Gain or loss']}><Gain g={r.gain} of={r.paid} f={f} /></Line></> : null}</dl>
        {r.even && r.away ? <div className="calc"><span className="s">{t([`سعر جرام ${purity} اللي ترجّع عنده فلوسك`, `Price a gram of ${purity} at which you get your money back`])}</span><br /><b className="n">{view.hide ? '••••' : f.price(r.even.toDecimalPlaces(2))}</b> <span className="s">{r.away.gt(0) ? <>{t(['أعلى من النهارده بـ ', 'above today by '])}<Num>{f.percent(r.away)}</Num></> : <>{t(['السعر النهارده أعلى منه، فإنت مغطّي فلوسك.', 'today’s price is above it, so your money is covered.'])}</>}</span></div> : <p className="s">{t(['اكتب سعر الشرا في صفحة الأصل عشان نحسب مكسبك وسعر التعادل.', 'Enter what you paid on the asset’s page to see your gain and the break-even price.'])}</p>}</> : <p className="s">{t(['راجع الأرقام اللي كتبتها.', 'Check the figures you entered.'])}</p>}</section></div>;
}
