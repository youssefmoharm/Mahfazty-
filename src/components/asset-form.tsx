'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { saveAsset } from '@/app/actions/records';
import { prepareAsset, type Errors, type Values } from '@/lib/entry';
import { formatter, type View } from '@/lib/format';
import { CURRENCY, FORM, PURITY, formsOf, priceName, tr } from '@/lib/i18n';
import { calculate } from '@/lib/ledger';
import { CURRENCIES, type Category, type Currency, type Market, type Portfolio } from '@/lib/types';
import { Input, Line, Pick, Select, focusError, type FieldKit } from './fields';
import { PurchaseFields, PurchaseLines, useDay } from './purchase';
import { Gain, Num } from './ui';

export function AssetForm({ category, portfolio, market, view, today, start: known }: { category: Category; portfolio: Portfolio; market: Market; view: View; today: string; start?: Values }) {
  const t = tr(view.lang), f = formatter({ ...view, hide: false }), router = useRouter(), [pending, start] = useTransition(), [ids] = useState(() => ({ asset: crypto.randomUUID(), tx: crypto.randomUUID() }));
  const [v, setV] = useState<Values>({ category, currency: 'EGP', fineness: category === 'gold' ? '875' : category === 'silver' ? '999' : '', form: formsOf(category)[0] ?? '', own: '100', gift: 'no', ...known });
  const [errors, setErrors] = useState<Errors>({});
  const metal = category === 'gold' || category === 'silver', pound = category === 'cash' && v.currency === 'EGP', whole = category === 'real_estate' || category === 'other';
  const day = useDay(v.acquiredOn, metal || (category === 'cash' && !pound), today);
  const p = useMemo(() => prepareAsset(v, ids, { portfolio, market, today, lang: view.lang, day: day.prices }), [v, ids, portfolio, market, today, view.lang, day.prices]);
  const now = useMemo(() => calculate(portfolio, market), [portfolio, market]);
  const kit: FieldKit = { v, errors, t, today, set: (k, x) => { setV({ ...v, [k]: x, ...(k === 'currency' ? { price: '' } : {}) }); if (errors[k]) setErrors({ ...errors, [k]: '' }); } };
  const live = metal ? market[category] : category === 'cash' && v.currency !== 'EGP' ? market[v.currency as 'USD'] : undefined;
  const currencies = CURRENCIES.map((c): [string, string] => [c, t(CURRENCY[c])]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (Object.keys(p.errors).length) { setErrors(p.errors); focusError(); return; }
    start(async () => {
      const r = await saveAsset(v, ids.asset, ids.tx);
      if (r.ok) router.push(`/assets/${r.id}`); else { setErrors(r.errors); focusError(); }
    });
  }
  const held = p.asset && p.after?.holdings.find(h => h.asset.id === p.asset!.id);
  const price = (hint: string) => <Input k="price" kit={kit} label={metal ? ['سعر الجرام بالجنيه', 'Price per gram, in pounds'] : ['سعر الصرف بالجنيه', 'Rate in pounds']} hint={hint} />;
  const kind = { category, currency: v.currency as Currency, fineness: v.fineness || null, unit: metal ? 'gram' : category === 'cash' ? 'money' : whole ? 'own' : 'share' } as const;

  return (
    <form noValidate onSubmit={submit}>
      <div className="fields two">
        {metal ? <>
          <Pick k="fineness" kit={kit} label={category === 'gold' ? ['العيار', 'Karat'] : ['النقاء', 'Purity']} options={PURITY[category].map(([k, n]) => [k, t(n)])} />
          <Pick k="form" kit={kit} label={['الشكل', 'Form']} options={formsOf(category).map(k => [k, t(FORM[k]!)])} />
          <Input k="quantity" kit={kit} label={['الوزن بالجرام', 'Weight in grams']} full={!!live} />
          {live ? null : price(t(['مفيش سعر سوق متاح دلوقتي، فاكتب السعر عندك.', 'There is no market price right now, so enter your local one.']))}
        </> : null}
        {category === 'cash' ? <>
          <Pick k="currency" kit={kit} label={['العملة', 'Currency']} options={currencies} />
          <Input k="quantity" kit={kit} label={['المبلغ', 'Amount']} />
          {pound || live ? null : price(t(['مفيش سعر متاح للعملة دي دلوقتي.', 'There is no rate for this currency right now.']))}
          <Input k="name" kit={kit} kind="text" label={['اسم المكان أو الحساب', 'Where it is kept']} hint={t(['مثلًا: حساب التوفير', 'For example: savings account'])} />
        </> : null}
        {category === 'stocks' || category === 'funds' ? <>
          <Input k="name" kit={kit} kind="text" full label={category === 'stocks' ? ['اسم السهم', 'Name of the share'] : ['اسم الصندوق', 'Name of the fund']} />
          <Input k="quantity" kit={kit} label={category === 'stocks' ? ['عدد الأسهم', 'Number of shares'] : ['عدد الوثايق', 'Number of units']} />
          <Input k="price" kit={kit} label={category === 'stocks' ? ['سعر السهم دلوقتي', 'Price per share now'] : ['سعر الوثيقة دلوقتي', 'Price per unit now']} />
          <Select k="currency" kit={kit} label={['عملة السعر', 'Price currency']} options={currencies} />
        </> : null}
        {whole ? <>
          {category === 'real_estate' ? <Pick k="form" kit={kit} label={['نوع العقار', 'Kind of property']} options={formsOf(category).map(k => [k, t(FORM[k]!)])} /> : null}
          <Input k="name" kit={kit} kind="text" label={['الاسم', 'Name']} hint={category === 'real_estate' ? t(['مثلًا: شقة المعادي', 'For example: Maadi flat']) : undefined} />
          {category === 'other' ? <Input k="kind" kit={kit} kind="text" label={['النوع', 'Category']} hint={t(['مثلًا: عربية، شركة، مقتنيات', 'For example: car, business, collectibles'])} /> : null}
          <Input k="price" kit={kit} label={['قيمته كلها دلوقتي بالجنيه', 'Its full value now, in pounds']} hint={t(['تقديرك أنت، وهيظهر إنه تقديري.', 'Your own estimate, and shown as one.'])} />
        </> : null}
        {pound ? null : <PurchaseFields {...{ kit, day, f }} asset={kind} />}
      </div>
      {pound || category === 'stocks' || category === 'funds' || (category === 'cash' && !live) ? null : <details className="more" style={{ marginTop: 16 }} open={['own', 'price'].some(k => errors[k]) || undefined}><summary>{t(['تفاصيل أكتر (اختياري)', 'More details (optional)'])}</summary><div className="fields two" style={{ padding: '8px 0 4px' }}>
        {live && (metal || category === 'cash') ? price(t(['سيبه فاضي عشان يمشي مع سعر السوق.', 'Leave it empty to follow the market price.'])) : null}
        {metal ? <Input k="name" kit={kit} kind="text" label={['اسم مميز', 'Your own name for it']} /> : null}
        {whole ? <Input k="own" kit={kit} label={['نصيبك منه %', 'Your share, %']} /> : null}
        {category === 'real_estate' ? <Input k="location" kit={kit} kind="text" label={['المكان', 'Location']} /> : null}
      </div></details>}
      <div className="preview" aria-live="polite">{held && p.after && p.tx ? <>
        <div className="s">{t(whole ? ['قيمة نصيبك', 'Value of your share'] : ['القيمة دلوقتي', 'Value now'])}</div>
        <div className="big" style={{ fontSize: 28 }}><Num>{f.whole(held.value!)}</Num> <small>{f.unit}</small></div>
        {pound ? null : <p className="s"><Num>{f.quantity(held.asset, held.position.quantity)} × {f.price(p.tx.price!)}</Num> {t(priceName(held.asset))}{held.source === 'market' ? t(['، تقدير بسعر عالمي وممكن يختلف عن سعر المحل', ', estimated from world prices; shops may differ']) : ''}</p>}
        <dl style={{ marginTop: 8 }}><Line t={t} k={['صافي ثروتك دلوقتي', 'Net worth now']}><Num>{f.whole(now.netWorth)}</Num></Line><Line t={t} k={['بعد الحفظ', 'After saving']}><Num>{f.whole(p.after.netWorth)}</Num></Line>
          {held.gain ? <Line t={t} k={['المكسب أو الخسارة', 'Gain or loss']}><Gain g={held.gain} of={held.position.cost} f={f} /></Line> : null}
          {metal ? <PurchaseLines x={p.tx} f={f} /> : null}</dl>
      </> : <p className="s">{t(['اكتب البيانات، وهتشوف تأثيرها هنا قبل ما تحفظ.', 'Fill this in to see the effect here before you save.'])}</p>}</div>
      {metal ? <div className="note" style={{ marginBottom: 20 }}><span>{t(['القيمة دلوقتي من غير المصنعية، لأنها غالبًا مش بترجع عند البيع.', 'Today’s value leaves out the making charge, because you usually don’t get it back when you sell.'])}</span></div> : null}
      {errors.form ? <p className="err" role="alert" tabIndex={-1}>{errors.form}</p> : null}
      <div className="act"><button className="btn p" disabled={pending}>{t(pending ? ['بيتحفظ…', 'Saving…'] : ['أضف الأصل', 'Add asset'])}</button><Link className="btn" href="/assets">{t(['إلغاء', 'Cancel'])}</Link></div>
    </form>
  );
}
