'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { clearAsset, saveAsset } from '@/app/actions/records';
import { prepareAsset, type Errors, type Values } from '@/lib/entry';
import { formatter, type View } from '@/lib/format';
import { CATEGORY, CURRENCY, FORM, PURITY, formsOf, priceName, tr, type Pair } from '@/lib/i18n';
import { calculate } from '@/lib/ledger';
import { CURRENCIES, type Category, type Currency, type Market, type Portfolio } from '@/lib/types';
import { Input, Line, Pick, Select, focusError, type FieldKit } from './fields';
import { PurchaseFields, PurchaseLines, useDay } from './purchase';
import { FormMode, StepButtons, Steps, useFlat, useSteps, type Question } from './steps';
import { Gain, Num } from './ui';
import { offerUndo } from './undo';

/** What was chosen the last time an asset of this kind was added. */
function lastChoices(category: Category, p: Portfolio): Values {
  const when = (id: string) => p.transactions.find(x => x.type === 'open' && x.assetId === id)?.seq ?? 0, a = p.assets.filter(x => x.category === category).sort((x, y) => when(y.id) - when(x.id))[0];
  return a ? { currency: a.currency, ...(a.fineness && (category === 'gold' || category === 'silver') ? { fineness: PURITY[category].find(([k]) => Number(k) === Number(a.fineness))?.[0] ?? '' } : {}), ...(a.form ? { form: a.form } : {}) } : {};
}

export function AssetForm({ category, portfolio, market, view, today, start: known, flat: wasFlat = false }: { category: Category; portfolio: Portfolio; market: Market; view: View; today: string; start?: Values; flat?: boolean }) {
  const t = tr(view.lang), f = formatter({ ...view, hide: false }), router = useRouter(), [pending, start] = useTransition(), [ids] = useState(() => ({ asset: crypto.randomUUID(), tx: crypto.randomUUID() }));
  const [v, setV] = useState<Values>({ category, currency: 'EGP', fineness: category === 'gold' ? '875' : category === 'silver' ? '999' : '', form: formsOf(category)[0] ?? '', own: '100', gift: 'no', ...lastChoices(category, portfolio), ...known }), [flat, setFlat] = useFlat(wasFlat);
  const [errors, setErrors] = useState<Errors>({});
  const metal = category === 'gold' || category === 'silver', pound = category === 'cash' && v.currency === 'EGP', whole = category === 'real_estate' || category === 'other';
  const day = useDay(v.acquiredOn, metal || (category === 'cash' && !pound), today);
  const p = useMemo(() => prepareAsset(v, ids, { portfolio, market, today, lang: view.lang, day: day.prices }), [v, ids, portfolio, market, today, view.lang, day.prices]);
  const now = useMemo(() => calculate(portfolio, market), [portfolio, market]);
  const kit: FieldKit = { v, errors, t, today, set: (k, x) => { setV({ ...v, [k]: x, ...(k === 'currency' ? { price: '' } : {}) }); if (errors[k]) setErrors({ ...errors, [k]: '' }); } };
  const live = metal ? market[category] : category === 'cash' && v.currency !== 'EGP' ? market[v.currency as 'USD'] : undefined;
  const currencies = CURRENCIES.map((c): [string, string] => [c, t(CURRENCY[c])]);

  const held = p.asset && p.after?.holdings.find(h => h.asset.id === p.asset!.id);
  const price = (hint: string) => <Input k="price" kit={kit} label={metal ? ['سعر الجرام بالجنيه', 'Price per gram, in pounds'] : ['سعر الصرف بالجنيه', 'Rate in pounds']} hint={hint} />;
  const kind = { category, currency: v.currency as Currency, fineness: v.fineness || null, unit: metal ? 'gram' : category === 'cash' ? 'money' : whole ? 'own' : 'share' } as const;

  // Each box is written once here, and the two ways of asking put them in place.
  const box = {
    fineness: metal ? <Pick k="fineness" kit={kit} label={category === 'gold' ? ['العيار', 'Karat'] : ['النقاء', 'Purity']} options={PURITY[category].map(([k, n]) => [k, t(n)])} /> : null,
    form: metal || category === 'real_estate' ? <Pick k="form" kit={kit} label={metal ? ['الشكل', 'Form'] : ['نوع العقار', 'Kind of property']} options={formsOf(category).map(k => [k, t(FORM[k]!)])} /> : null,
    quantity: whole ? null : <Input k="quantity" kit={kit} full={metal && !!live} label={metal ? ['الوزن بالجرام', 'Weight in grams'] : category === 'cash' ? ['المبلغ', 'Amount'] : category === 'stocks' ? ['عدد الأسهم', 'Number of shares'] : ['عدد الوثايق', 'Number of units']} />,
    // Without a market price today, the person's own is the only one there is.
    price: whole ? <Input k="price" kit={kit} label={['قيمته كلها دلوقتي بالجنيه', 'Its full value now, in pounds']} hint={t(['تقديرك أنت، وهيظهر إنه تقديري.', 'Your own estimate, and shown as one.'])} />
      : category === 'stocks' || category === 'funds' ? <Input k="price" kit={kit} label={category === 'stocks' ? ['سعر السهم دلوقتي', 'Price per share now'] : ['سعر الوثيقة دلوقتي', 'Price per unit now']} />
      : pound || live ? null : price(metal ? t(['مفيش سعر سوق متاح دلوقتي، فاكتب السعر عندك.', 'There is no market price right now, so enter your local one.']) : t(['مفيش سعر متاح للعملة دي دلوقتي.', 'There is no rate for this currency right now.'])),
    currency: category === 'cash' ? <Pick k="currency" kit={kit} label={['العملة', 'Currency']} options={currencies} /> : category === 'stocks' || category === 'funds' ? <Select k="currency" kit={kit} label={['عملة السعر', 'Price currency']} options={currencies} /> : null,
    name: metal ? null : <Input k="name" kit={kit} kind="text" full={category === 'stocks' || category === 'funds'} label={category === 'cash' ? ['اسم المكان أو الحساب', 'Where it is kept'] : category === 'stocks' ? ['اسم السهم', 'Name of the share'] : category === 'funds' ? ['اسم الصندوق', 'Name of the fund'] : ['الاسم', 'Name']} hint={category === 'cash' ? t(['مثلًا: حساب التوفير', 'For example: savings account']) : category === 'real_estate' ? t(['مثلًا: شقة المعادي', 'For example: Maadi flat']) : undefined} />,
    kind: category === 'other' ? <Input k="kind" kit={kit} kind="text" label={['النوع', 'Category']} hint={t(['مثلًا: عربية، شركة، مقتنيات', 'For example: car, business, collectibles'])} /> : null,
  };
  const bought = (part?: 'when' | 'paid' | 'more') => (pound ? null : <PurchaseFields {...{ kit, day, f, part }} asset={kind} />);
  const optional = <>
    {live && (metal || category === 'cash') ? price(t(['سيبه فاضي عشان يمشي مع سعر السوق.', 'Leave it empty to follow the market price.'])) : null}
    {metal ? <Input k="name" kit={kit} kind="text" label={['اسم مميز', 'Your own name for it']} /> : null}
    {whole && (flat || known) ? <Input k="own" kit={kit} label={['نصيبك منه %', 'Your share, %']} /> : null}
    {category === 'real_estate' ? <Input k="location" kit={kit} kind="text" label={['المكان', 'Location']} /> : null}
  </>, hasOptional = (whole && (flat || !!known || category === 'real_estate')) || (!!live && !pound) || metal;
  const it = CATEGORY[category], when: Question = { key: 'when', title: ['جالك إزاي وإمتى؟', 'How and when did you get it?'], hint: metal ? ['التاريخ بيجيب سعر الدهب يومها. مش فاكر اليوم؟ أقرب تاريخ يكفي.', 'The date finds that day’s price. Not sure of the day? The nearest one will do.'] : ['مش فاكر التاريخ؟ سيبه فاضي.', 'Not sure of the date? Leave it empty.'], keys: ['gift', 'acquiredOn'], node: bought('when') };
  const paid: Question = { key: 'paid', title: v.gift === 'yes' ? ['كان يسوى كام؟', 'What was it worth?'] : ['دفعت فيه كام؟', 'What did you pay?'], hint: ['عشان نقولك كسبان ولا خسران.', 'So we can tell you whether you gained or lost.'], keys: ['cost'], node: bought('paid') };
  const list: Question[] = [
    ...(metal ? [{ key: 'type', title: [`${it[0]} إيه؟`, `What kind of ${it[1].toLowerCase()}?`] as Pair, keys: ['fineness', 'form'], node: <>{box.fineness}{box.form}</> }, { key: 'much', title: ['وزنه كام؟', 'How much does it weigh?'] as Pair, hint: ['مكتوب في الفاتورة أو على القطعة.', 'It is on the receipt or on the piece.'] as Pair, keys: ['quantity', 'price'], node: <>{box.quantity}{box.price}</> }] : []),
    ...(category === 'cash' ? [{ key: 'type', title: ['بأنهي عملة؟', 'In which currency?'] as Pair, keys: ['currency'], node: box.currency }, { key: 'much', title: ['معاك كام؟', 'How much do you have?'] as Pair, keys: ['quantity', 'price'], node: <>{box.quantity}{box.price}</> }, { key: 'name', title: ['شايلهم فين؟', 'Where do you keep it?'] as Pair, hint: ['اختياري، بس بيفرق لو عندك أكتر من حساب.', 'Optional, but it helps if you have more than one account.'] as Pair, keys: ['name'], node: box.name }] : []),
    ...(category === 'stocks' || category === 'funds' ? [{ key: 'name', title: (category === 'stocks' ? ['سهم إيه؟', 'Which share?'] : ['صندوق إيه؟', 'Which fund?']) as Pair, keys: ['name'], node: box.name }, { key: 'much', title: ['معاك كام؟', 'How many do you have?'] as Pair, keys: ['quantity'], node: box.quantity }, { key: 'price', title: ['سعر الواحد دلوقتي كام؟', 'What is one worth now?'] as Pair, keys: ['price', 'currency'], node: <>{box.price}{box.currency}</> }] : []),
    ...(whole ? [{ key: 'name', title: (category === 'real_estate' ? ['عقار إيه؟', 'Which property?'] : ['هو إيه؟', 'What is it?']) as Pair, keys: ['form', 'name', 'kind'], node: <>{box.form}{box.name}{box.kind}</> }, { key: 'price', title: ['يسوى كام دلوقتي؟', 'What is it worth now?'] as Pair, keys: ['price', 'own'], node: <>{box.price}<Input k="own" kit={kit} label={['نصيبك منه %', 'Your share, %']} hint={t(['سيبها 100 لو كله ليك.', 'Leave 100 if it is all yours.'])} /></> }] : []),
    ...(pound ? [] : [when, paid]),
  ];
  const s = useSteps(list, p.errors, setErrors), stepped = !flat && !known;
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (stepped && !s.done) { s.next(); return; }
    const wrong = (x: Errors) => { if (stepped) s.open(x); else { setErrors(x); focusError(); } };
    if (Object.keys(p.errors).length) { wrong(p.errors); return; }
    start(async () => {
      const r = await saveAsset(v, ids.asset, ids.tx);
      if (r.ok) { offerUndo({ text: t([`«${p.asset!.name}» اتضاف.`, `“${p.asset!.name}” was added.`]), undo: () => clearAsset(ids.asset), to: '/assets' }); router.push(`/assets/${r.id}`); } else wrong(r.errors);
    });
  }
  const more = ['own', 'price', 'making', 'dayPrice', 'name', 'location'].some(k => errors[k]);
  const review = <>
      <div className="preview" aria-live="polite">{held && p.after && p.tx ? <>
        <div className="s">{t(whole ? ['قيمة نصيبك', 'Value of your share'] : ['القيمة دلوقتي', 'Value now'])}</div>
        <div className="big" style={{ fontSize: 28 }}><Num>{f.whole(held.value!)}</Num> <small>{f.unit}</small></div>
        {pound ? null : <p className="s"><Num>{f.quantity(held.asset, held.position.quantity)} × {f.price(p.tx.price!)}</Num> {t(priceName(held.asset))}{held.source === 'market' ? t(['، تقدير بسعر عالمي وممكن يختلف عن سعر المحل', ', estimated from world prices; shops may differ']) : ''}</p>}
        <dl className="mt-s"><Line t={t} k={['صافي ثروتك دلوقتي', 'Net worth now']}><Num>{f.whole(now.netWorth)}</Num></Line><Line t={t} k={['بعد الحفظ', 'After saving']}><Num>{f.whole(p.after.netWorth)}</Num></Line>
          {held.gain ? <Line t={t} k={['المكسب أو الخسارة', 'Gain or loss']}><Gain g={held.gain} of={held.position.cost} f={f} /></Line> : null}
          {metal ? <PurchaseLines x={p.tx} f={f} /> : null}</dl>
      </> : <p className="s">{t(['اكتب البيانات، وهتشوف تأثيرها هنا قبل ما تحفظ.', 'Fill this in to see the effect here before you save.'])}</p>}</div>
      {metal ? <div className="note" style={{ marginBottom: 20 }}><span>{t(['القيمة دلوقتي من غير المصنعية، لأنها غالبًا مش بترجع عند البيع.', 'Today’s value leaves out the making charge, because you usually don’t get it back when you sell.'])}</span></div> : null}
</>;
  const save = <>{errors.form ? <p className="err" role="alert" tabIndex={-1}>{errors.form}</p> : null}
      <div className="act">{stepped ? <button type="button" className="btn" disabled={pending} aria-busy={pending} onClick={() => s.go(s.step - 1)}>{t(['رجوع', 'Back'])}</button> : null}<button className="btn p" disabled={pending} aria-busy={pending}>{t(pending ? ['بيتحفظ…', 'Saving…'] : ['أضف الأصل', 'Add asset'])}</button><Link className="btn" href="/assets">{t(['إلغاء', 'Cancel'])}</Link></div></>;

  if (stepped) return <form noValidate onSubmit={submit} className="card stepform"><Steps lang={view.lang} list={list} s={s} review={<>{review}
      {hasOptional ? <details className="more" open={more || undefined}><summary>{t(['تفاصيل أكتر (اختياري)', 'More details (optional)'])}</summary><div className="fields two" style={{ padding: '8px 0 14px' }}>{metal ? bought('more') : null}{optional}</div></details> : null}{save}</>} />
      <StepButtons lang={view.lang} s={s} /><FormMode lang={view.lang} flat={false} set={setFlat} /></form>;
  return (
    <form noValidate onSubmit={submit}>
      <div className="fields two">
        {whole || category === 'cash' ? null : <>{box.name}</>}{metal ? <>{box.fineness}{box.form}</> : null}{category === 'cash' ? box.currency : null}{whole ? <>{box.form}{box.name}{box.kind}</> : null}
        {box.quantity}{box.price}{category === 'stocks' || category === 'funds' ? box.currency : null}{category === 'cash' ? box.name : null}
        {bought()}
      </div>
      {hasOptional ? <details className="more mt-l" open={['own', 'price'].some(k => errors[k]) || undefined}><summary>{t(['تفاصيل أكتر (اختياري)', 'More details (optional)'])}</summary><div className="fields two" style={{ padding: '8px 0 4px' }}>{optional}</div></details> : null}
      {review}{save}
      {known ? null : <FormMode lang={view.lang} flat set={setFlat} />}
    </form>
  );
}
