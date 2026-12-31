'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { saveAsset } from '@/app/actions/records';
import { prepareAsset, type Errors, type Prepared, type Values } from '@/lib/entry';
import { formatter, type View } from '@/lib/format';
import { CATEGORY, CURRENCY, PURITY, tr, type Pair } from '@/lib/i18n';
import { CURRENCIES, type Category, type Market, type Portfolio } from '@/lib/types';
import { whyValue } from '@/lib/why';
import { Input, Pick, focusError, type FieldKit } from './fields';
import { Icon, type IconName } from './icons';
import { Dot, Num } from './ui';

type Kind = 'pounds' | 'gold' | 'money';
const KINDS: [Kind, IconName, Pair, Pair, Values][] = [
  ['pounds', 'bank', ['فلوس بالجنيه', 'Money in pounds'], ['في البنك أو في البيت', 'In the bank or at home'], { category: 'cash', currency: 'EGP' }],
  ['gold', 'assets', ['دهب', 'Gold'], ['سبايك أو جنيهات أو مشغولات', 'Bars, coins or jewellery'], { category: 'gold', fineness: '875', form: 'jewellery', gift: 'no' }],
  ['money', 'moves', ['دولار أو عملة تانية', 'Dollars or another currency'], ['كاش أو حساب بالعملة', 'Cash or a currency account'], { category: 'cash', currency: 'USD', gift: 'no' }],
];
const REST: Category[] = ['savings', 'real_estate', 'stocks', 'funds', 'silver', 'lent', 'other'];
const STEPS: Pair[] = [['عندك إيه؟', 'What do you have?'], ['التفاصيل', 'The details'], ['راجع واحفظ', 'Check and save']];

/** The first asset in three short steps. The demo gives its own `keep`, which holds the asset in the page and saves nothing. */
export function Guide({ market, portfolio, view, today, keep }: { market: Market; portfolio: Portfolio; view: View; today: string; keep?: (p: Prepared) => void }) {
  const t = tr(view.lang), f = formatter({ ...view, hide: false }), router = useRouter(), [pending, start] = useTransition(), [ids, setIds] = useState(() => ({ asset: crypto.randomUUID(), tx: crypto.randomUUID() }));
  const [step, setStep] = useState(0), [kind, setKind] = useState<Kind | null>(null), [v, setV] = useState<Values>({}), [errors, setErrors] = useState<Errors>({}), title = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  // Someone using a keyboard or a screen reader lands on the new step's title.
  useEffect(() => { if (moved.current) title.current?.focus(); }, [step]);
  const go = (n: number) => { moved.current = true; setStep(n); };
  const p = prepareAsset(v, ids, { portfolio, market, today, lang: view.lang }), held = p.asset && p.after?.holdings.find(h => h.asset.id === p.asset!.id);
  const kit: FieldKit = { v, errors, t, today, set: (k, x) => { setV({ ...v, [k]: x }); if (errors[k]) setErrors({ ...errors, [k]: '' }); } };
  const live = kind === 'gold' ? market.gold : kind === 'money' ? market[v.currency as 'USD'] : null;
  const check = (e: React.FormEvent) => { e.preventDefault(); if (Object.keys(p.errors).length) { setErrors(p.errors); focusError(); } else go(2); };
  const save = () => {
    if (keep) { keep(p); setIds({ asset: crypto.randomUUID(), tx: crypto.randomUUID() }); setV({}); setKind(null); go(0); return; }
    start(async () => {
      try { const r = await saveAsset(v, ids.asset, ids.tx); if (r.ok) router.push('/overview?first=1'); else { setErrors(r.errors); go(1); focusError(); } }
      catch { setErrors({ form: t(['ماوصلناش للموقع. اللي كتبته لسه هنا، جرّب تاني.', 'We could not reach the app. What you typed is still here; try again.']) }); }
    });
  };
  const why = held && whyValue({ totals: p.after!, portfolio: p.next!, market, f }, held);

  return <section className="card guide">
    <ol className="stepbar">{STEPS.map((s, i) => <li key={s[1]} aria-current={i === step ? 'step' : undefined} className={i < step ? 'past' : undefined}><span aria-hidden="true">{i + 1}</span>{t(s)}</li>)}</ol>
    {step === 0 ? <><h2 ref={title} tabIndex={-1}>{t(['عندك إيه من دول؟', 'Which of these do you have?'])}</h2><p className="s">{t(['اختار أسهل حاجة تبدأ بيها. الباقي تضيفه بعدين براحتك.', 'Pick the easiest one to start with. You can add the rest whenever you like.'])}</p>
        <div className="starts">{KINDS.map(([k, icon, name, text, values]) => <button key={k} type="button" onClick={() => { if (k !== kind) { setV(values); setErrors({}); } setKind(k); go(1); }}><span className="tile"><Icon n={icon} /></span><span><b>{t(name)}</b><span className="s">{t(text)}</span></span><Icon n="chevron" size={18} /></button>)}</div>
        {keep ? null : <><p className="s">{t(['عندك حاجة تانية؟ دي بتاخد وقت أطول شوية:', 'Something else? These take a little longer:'])}</p><div className="chips">{REST.map(k => <Link key={k} className="pill edge" href={`/assets/new/${k}`}><Dot c={k} />{t(CATEGORY[k])}</Link>)}<Link className="pill edge" href="/import">{t(['من ملف Excel', 'From an Excel file'])}</Link></div></>}</>
    : step === 1 ? <form noValidate onSubmit={check}><h2 ref={title} tabIndex={-1}>{t(KINDS.find(k => k[0] === kind)![2])}</h2>
        <p className="s mb">{kind === 'pounds' ? t(['اكتب المبلغ اللي معاك دلوقتي. مش بنتصل بأي بنك، أنت اللي بتكتب.', 'Enter what you have now. We never connect to a bank; you type it yourself.']) : kind === 'gold' ? t(['الوزن والعيار عشان نحسب قيمته النهارده. اللي دفعته وتاريخه عشان نعرف كسبان ولا خسران.', 'Weight and karat give today’s value. What you paid, and when, tell whether you gained or lost.']) : t(['المبلغ عشان نحسبه بسعر النهارده. اللي دفعته عشان نعرف كسبان ولا خسران.', 'The amount gives today’s value. What you paid tells whether you gained or lost.'])}</p>
        <div className="fields two">
          {kind === 'gold' ? <><Pick k="fineness" kit={kit} label={['العيار', 'Karat']} options={PURITY.gold.map(([k, n]) => [k, t(n)])} /><Input k="quantity" kit={kit} label={['الوزن بالجرام', 'Weight in grams']} full hint={t(['مكتوب في الفاتورة أو على القطعة.', 'It is on the receipt or on the piece.'])} /></> : null}
          {kind === 'money' ? <Pick k="currency" kit={kit} label={['العملة', 'Currency']} options={CURRENCIES.filter(c => c !== 'EGP').map(c => [c, t(CURRENCY[c])])} /> : null}
          {kind === 'gold' ? null : <Input k="quantity" kit={kit} label={['المبلغ', 'Amount']} full={kind === 'money'} />}
          {kind === 'pounds' ? <Input k="name" kit={kit} kind="text" label={['اسم الحساب أو المكان (اختياري)', 'Account or place (optional)']} hint={t(['مثلًا: حساب التوفير', 'For example: savings account'])} /> : null}
          {kind !== 'pounds' && !live ? <Input k="price" kit={kit} label={kind === 'gold' ? ['سعر الجرام بالجنيه', 'Price per gram, in pounds'] : ['سعر الصرف بالجنيه', 'Rate in pounds']} hint={t(['مفيش سعر سوق متاح دلوقتي، فاكتب السعر عندك.', 'There is no market price right now, so enter your local one.'])} /> : null}
          {kind === 'pounds' ? null : <><Input k="cost" kit={kit} label={['دفعت فيه كام؟', 'What did you pay?']} hint={kind === 'gold' ? t(['الإجمالي بالجنيه، بالمصنعية.', 'The total in pounds, making charge included.']) : t(['الإجمالي بالجنيه.', 'The total, in pounds.'])} />
            <Input k="acquiredOn" kit={kit} kind="date" label={kind === 'gold' ? ['اشتريته إمتى؟', 'When did you buy it?'] : ['اشتريته إمتى؟ (اختياري)', 'When did you buy it? (optional)']} hint={t(['مش فاكر اليوم؟ أقرب تاريخ يكفي.', 'Not sure of the day? The nearest one will do.'])} /></>}
        </div>
        {!keep && kind !== 'pounds' ? <p className="s gap">{t(['جالك هدية أو ورث؟ ', 'Was it a gift or inherited? '])}<Link className="link" href={`/assets/new/${kind === 'gold' ? 'gold' : 'cash'}`}>{t(['استخدم النموذج الكامل', 'Use the full form'])}</Link>.</p> : null}
        <div className="act gap"><button className="btn p">{t(['التالي', 'Next'])}</button><button type="button" className="btn" onClick={() => go(0)}>{t(['رجوع', 'Back'])}</button></div></form>
    : why && held ? <><h2 ref={title} tabIndex={-1}>{t(['ده اللي هيتسجل', 'This is what will be saved'])}</h2><p className="s">{why.text}</p>
        <div className="preview"><div className="ghead"><h3>{why.title}</h3></div><div className="big"><Num>{f.whole(held.value!)}</Num> <small>{f.unit}</small></div><dl className="whysum">{why.sum.slice(0, -1).map(([k, x]) => <div key={k}><dt>{k}</dt><dd><bdi>{x}</bdi></dd></div>)}{held.gain ? <div><dt>{t(held.gain.lt(0) ? ['الخسارة لحد دلوقتي', 'Loss so far'] : ['المكسب لحد دلوقتي', 'Gain so far'])}</dt><dd><Num>{f.signed(held.gain)}</Num></dd></div> : null}</dl>
          {why.prices.map(x => <p className="s" key={x.name}>{x.name}: <bdi>{x.price}</bdi>{t(['، من ', ', from '])}<bdi>{x.source}</bdi>{t(['، ', ', '])}<bdi>{x.when}</bdi></p>)}</div>
        <p className="s">{keep ? t(['دي تجربة: الأصل هيظهر في الصفحة دي بس، ومش هيتحفظ عندنا.', 'This is a demo: the asset appears on this page only and is not stored.']) : t(['تقدر تعدّله أو تمسحه في أي وقت.', 'You can change or delete it at any time.'])}</p>
        {errors.form ? <p className="err" role="alert">{errors.form}</p> : null}
        <div className="act gap"><button type="button" className="btn p" disabled={pending} aria-busy={pending} onClick={save}>{pending ? t(['بيحفظ…', 'Saving…']) : keep ? t(['ضيفه للتجربة', 'Add it to the demo']) : t(['احفظ وشوف ثروتي', 'Save and see my wealth'])}</button><button type="button" className="btn" disabled={pending} aria-busy={pending} onClick={() => go(1)}>{t(['عدّل', 'Change'])}</button></div></> : null}
  </section>;
}
