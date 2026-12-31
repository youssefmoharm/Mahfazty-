'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useMemo, useState, useTransition } from 'react';
import { followMarket, saveTx, setDeleted } from '@/app/actions/records';
import { USES_ACCOUNT, cashOf, currencyFor, prepareTx, valuesOf, type Errors, type Values } from '@/lib/entry';
import { formatter, type View } from '@/lib/format';
import { CURRENCY, TYPE, dateText, priceName, tr, type Pair } from '@/lib/i18n';
import { calculate, isPound, rateOf, type Totals } from '@/lib/ledger';
import { CURRENCIES, TX_TYPES, isSaved, type Asset, type Market, type Portfolio, type Tx, type TxType } from '@/lib/types';
import { Input, Line, Pick, Select, focusError, type FieldKit } from './fields';
import { PurchaseFields, PurchaseLines, useDay } from './purchase';
import { FormMode, StepButtons, Steps, useFlat, useSteps, type Question } from './steps';
import { Gain, Num } from './ui';
import { offerUndo } from './undo';

interface Props { portfolio: Portfolio; market: Market; view: View; today: string; start: Values; editing?: Tx; lockType?: boolean; back: string; flat?: boolean }

/** Which holdings make sense for each type. */
function choices(type: TxType, p: Portfolio, now: Totals): Asset[] {
  const pos = (a: Asset) => now.ledger.positions.get(a.id)!, seen = p.assets.filter(a => pos(a).count > 0), held = seen.filter(a => pos(a).quantity.gt(0) || a.category === 'cash');
  // Property goes last: it is the least likely thing to trade.
  const things = [...(type === 'buy' ? seen : held)].filter(a => !isPound(a) && (type === 'sell' || !isSaved(a))).sort((a, b) => Number(a.unit === 'own') - Number(b.unit === 'own'));
  if (type === 'deposit' || type === 'withdraw' || type === 'transfer') return seen.filter(a => a.category === 'cash');
  return type === 'interest' || type === 'fee' ? held : things;
}

/** Fills the choices a type needs, keeping the ones that still make sense. */
function settle(v: Values, p: Portfolio, now: Totals, market: Market, editing: boolean): Values {
  const type = v.type as TxType, out = { ...v }, list = choices(type, p, now), cash = cashOf(p, now);
  // The last transaction of the same kind is the best guess at what comes next.
  const last = editing ? undefined : p.transactions.filter(x => x.type === type && !x.deletedAt).sort((a, b) => b.seq - a.seq)[0];
  if (!editing) {
    if (list.length && !list.some(a => a.id === out.assetId)) out.assetId = (list.find(a => a.id === last?.assetId) ?? list[0]!).id;
    const debts = p.liabilities.filter(l => now.ledger.debts.get(l.id)!.balance.gt(0));
    if (type === 'repay' && !debts.some(l => l.id === out.liabilityId)) out.liabilityId = debts[0]?.id ?? '';
  }
  const from = p.assets.find(a => a.id === out.assetId), targets = cash.filter(a => a.id !== out.assetId && a.currency === from?.currency);
  if (type === 'transfer' && !targets.some(a => a.id === out.toAssetId)) out.toAssetId = targets[0]?.id ?? '';
  const accounts = accountsFor(type, out, p, now);
  if (out.accountId === undefined || (out.accountId && !accounts.some(a => a.id === out.accountId))) {
    out.accountId = type === 'borrow' ? '' : type === 'interest' && from?.category === 'cash' ? from.id : accounts.find(a => a.id === last?.accountId)?.id ?? accounts.find(isPound)?.id ?? accounts[0]?.id ?? '';
  }
  if (!editing && from && isSaved(from) && !out.accountId) out.currency = from.currency;
  const { currency } = currencyFor(type, out, p);
  if (out.rateFor !== currency) { out.rate = editing && !out.rateFor ? out.rate ?? '' : currency === 'EGP' ? '' : rateOf(currency, market)?.toFixed() ?? ''; out.rateFor = currency; }
  return out;
}
function accountsFor(type: TxType, v: Values, p: Portfolio, now: Totals) {
  const debt = type === 'repay' ? p.liabilities.find(l => l.id === v.liabilityId) : undefined, saved = p.assets.find(a => a.id === v.assetId);
  return cashOf(p, now).filter(a => (!debt || a.currency === debt.currency) && (!saved || !isSaved(saved) || a.currency === saved.currency) && !((type === 'buy' || type === 'sell') && a.id === v.assetId));
}
const ACCOUNT: Partial<Record<TxType, [Pair, Pair]>> = {
  buy: [['دفعت من', 'Paid from'], ['فلوس من برّه محفظتك', 'Money from outside your portfolio']], sell: [['الفلوس راحت على', 'Money went to'], ['برّه محفظتك', 'Outside your portfolio']],
  dividend: [['نزلت على', 'Paid into'], ['برّه محفظتك', 'Outside your portfolio']], interest: [['نزلت على', 'Paid into'], ['برّه محفظتك', 'Outside your portfolio']],
  fee: [['دفعت من', 'Paid from'], ['فلوس من برّه محفظتك', 'Money from outside your portfolio']], borrow: [['الفلوس دخلت على', 'Money went into'], ['برّه محفظتك', 'Outside your portfolio']],
  repay: [['دفعت من', 'Paid from'], ['فلوس من برّه محفظتك', 'Money from outside your portfolio']],
};
const ASSET_LABEL: Partial<Record<TxType, Pair>> = { buy: ['اشتريت من', 'What you bought'], sell: ['بعت من', 'What you sold'], deposit: ['الحساب', 'Account'], withdraw: ['الحساب', 'Account'], transfer: ['من', 'From'], dividend: ['من أصل', 'From which asset'], interest: ['من أصل', 'From which asset'], fee: ['على أصل', 'For which asset'], value: ['الأصل', 'Asset'] };

export function TxForm({ portfolio, market, view, today, start, editing, lockType, back, flat: wasFlat = false }: Props) {
  const t = tr(view.lang), f = formatter({ ...view, hide: false }), router = useRouter(), [pending, go] = useTransition();
  const [ids] = useState(() => ({ tx: editing?.id ?? crypto.randomUUID(), liability: crypto.randomUUID() }));
  const now = useMemo(() => calculate(portfolio, market), [portfolio, market]);
  const [v, setV] = useState<Values>(() => settle(editing ? valuesOf(editing, portfolio) : { type: 'buy', date: today, currency: 'EGP', ...start }, portfolio, now, market, !!editing));
  const [errors, setErrors] = useState<Errors>({}), [flat, setFlat] = useFlat(wasFlat);
  const type = v.type as TxType, asset = portfolio.assets.find(a => a.id === v.assetId), list = choices(type, portfolio, now), accounts = accountsFor(type, v, portfolio, now);
  const day = useDay(v.acquiredOn, type === 'open' && (asset?.unit === 'gram' || asset?.unit === 'money'), today);
  const p = useMemo(() => prepareTx(v, ids, { portfolio, market, today, lang: view.lang, day: day.prices }, editing), [v, ids, portfolio, market, today, view.lang, editing, day.prices]);
  const kit: FieldKit = {
    v, errors, t, today,
    set: (k, x) => { const next = { ...v, [k]: x }; if (k === 'type') delete next.accountId; setV(settle(next, portfolio, now, market, !!editing)); setErrors(k === 'type' ? {} : { ...errors, [k]: '', form: '' }); },
  };
  const { currency, fixed } = currencyFor(type, v, portfolio), money = t(CURRENCY[currency]), names = (xs: Asset[]) => xs.map((a): [string, string] => [a.id, a.name]);
  const debts = portfolio.liabilities.filter(l => now.ledger.debts.get(l.id)!.balance.gt(0) || l.id === editing?.liabilityId), debt = portfolio.liabilities.find(l => l.id === v.liabilityId);
  const missing = editing ? false : type === 'borrow' ? false : type === 'repay' ? !debts.length : !list.length;

  const holding = asset && now.ledger.positions.get(asset.id), quantityLabel: Pair = asset?.unit === 'own' ? ['النسبة من الأصل كله %', 'Share of the whole, %'] : asset?.unit === 'money' ? ['المبلغ بالعملة', 'Amount of the currency'] : ['الكمية', 'Quantity'];
  const accountField = ACCOUNT[type], kinds = TX_TYPES.filter(k => k !== 'open').map((k): [string, string] => [k, t(TYPE[k])]);
  const box = {
    name: type === 'borrow' ? <Input k="name" kit={kit} kind="text" full label={['اسم الالتزام', 'Name of the liability']} hint={t(['مثلًا: قرض البنك', 'For example: bank loan'])} /> : null,
    debt: type === 'repay' ? <Select k="liabilityId" kit={kit} full label={['الالتزام', 'Liability']} options={debts.map(l => [l.id, l.name])} hint={debt ? <>{t(['المتبقي', 'Still owed'])} <Num>{f.own(now.ledger.debts.get(debt.id)!.balance)}</Num> {t(CURRENCY[debt.currency])}</> : undefined} /> : null,
    asset: ASSET_LABEL[type] && !(lockType && asset) ? <Select k="assetId" kit={kit} full={type !== 'transfer'} label={ASSET_LABEL[type]!} options={names(asset && !list.includes(asset) ? [asset, ...list] : list)} /> : null,
    to: type === 'transfer' ? <Select k="toAssetId" kit={kit} label={['إلى', 'To']} options={names(cashOf(portfolio, now).filter(a => a.id !== v.assetId && a.currency === asset?.currency))} /> : null,
    quantity: ['open', 'buy', 'sell'].includes(type) ? <Input k="quantity" kit={kit} label={quantityLabel} hint={type === 'sell' && asset && holding ? <>{t(['معاك', 'You hold'])} <Num>{f.quantity(asset, holding.quantity)}</Num> {f.unitName(asset)}</> : asset ? f.unitName(asset) : undefined} /> : null,
    price: (type === 'value' || type === 'open') && asset && !isPound(asset) && !isSaved(asset) ? <Input k="price" kit={kit} label={priceName(asset)} hint={asset.category === 'cash' ? undefined : t(CURRENCY[asset.currency])} /> : null,
    cost: type === 'open' && asset && isSaved(asset) && asset.currency !== 'EGP' ? <Input k="cost" kit={kit} label={['دفعت فيها كام بالجنيه', 'What it cost, in pounds']} /> : null,
    purchase: type === 'open' && asset && !isPound(asset) && !isSaved(asset) ? <PurchaseFields {...{ kit, asset, day, f }} before={editing} /> : null,
    amount: type !== 'value' && type !== 'open' ? <Input k="amount" kit={kit} label={type === 'repay' ? ['اللي بيخصم من الأصل', 'Amount off the balance'] : type === 'borrow' ? ['المبلغ المتبقي عليك', 'Amount you owe'] : type === 'buy' || type === 'sell' ? ['المبلغ كله', 'Total amount'] : ['المبلغ', 'Amount']} hint={<>{money}{type === 'buy' ? t(['، من غير المصاريف', ', without fees']) : type === 'sell' ? t(['، قبل خصم المصاريف', ', before fees']) : ''}</>} /> : null,
    account: accountField ? <Select k="accountId" kit={kit} full label={accountField[0]} options={[...names(accounts), ['', t(accountField[1])]]} /> : null,
    currency: USES_ACCOUNT.includes(type) && !fixed && !(editing && type === 'borrow') ? <Select k="currency" kit={kit} label={['العملة', 'Currency']} options={CURRENCIES.map(c => [c, t(CURRENCY[c])])} /> : null,
    rate: type !== 'value' && type !== 'open' && currency !== 'EGP' ? <Input k="rate" kit={kit} label={['سعر الصرف بالجنيه', 'Rate in pounds']} hint={t(['سعر يوم المعاملة.', 'The rate on the day.'])} /> : null,
    fee: ['buy', 'sell', 'repay'].includes(type) ? <Input k="fee" kit={kit} label={type === 'repay' ? ['فوايد ومصاريف (اختياري)', 'Interest and fees (optional)'] : ['المصاريف (اختياري)', 'Fees (optional)']} hint={money} /> : null,
    date: <Input k="date" kit={kit} kind="date" label={type === 'open' ? ['اتضاف لمحفظتك يوم', 'Added to your records on'] : ['التاريخ', 'Date']} />,
    memo: <Input k="memo" kit={kit} kind="text" label={['ملاحظة (اختياري)', 'Note (optional)']} />,
  };
  const ask = {
    type: { key: 'type', title: ['حصل إيه؟', 'What happened?'], keys: ['type'], node: <Pick k="type" kit={kit} label={['نوع المعاملة', 'Kind of transaction']} options={kinds} /> },
    which: { key: 'which', title: type === 'borrow' ? ['لمين؟', 'Owed to whom?'] : type === 'repay' ? ['بتسدد إيه؟', 'What are you repaying?'] : type === 'transfer' ? ['من فين لفين؟', 'From where to where?'] : ['على إيه؟', 'On which one?'], keys: ['name', 'liabilityId', 'assetId', 'toAssetId'], node: <>{box.name}{box.debt}{box.asset}{box.to}</> },
    much: { key: 'much', title: ['كام؟', 'How much?'], keys: ['quantity', 'price', 'amount', 'currency', 'rate'], node: <>{box.quantity}{box.price}{box.amount}{box.currency}{box.rate}</> },
    account: { key: 'account', title: ['الفلوس منين أو على فين؟', 'Where did the money come from or go?'], keys: ['accountId'], node: box.account },
    date: { key: 'date', title: ['إمتى؟', 'When?'], keys: ['date'], node: box.date },
  } satisfies Record<string, Question>;
  const asked: Question[] = [ask.type, ask.which, ask.much, ...(accountField ? [ask.account] : []), ask.date];
  // An edit, and a form that arrived already filled in, are quicker to read all at once.
  const ready = !!editing || !!lockType || !!start.amount, stepped = !ready && !flat, s = useSteps(asked, p.errors, setErrors);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (stepped && !s.done) { s.next(); return; }
    const wrong = (x: Errors) => { if (stepped) s.open(x); else { setErrors(x); focusError(); } };
    if (Object.keys(p.errors).length) { wrong(p.errors); return; }
    go(async () => {
      const r = await saveTx(v, ids.tx, ids.liability, editing ? editing.edits : null);
      if (!r.ok) { wrong(r.errors); return; }
      const to = lockType || editing ? back : `/transactions/${r.id}`;
      // A typed price also stops the asset from following the market, so taking it back puts that right too.
      if (!editing) offerUndo({ text: t(['المعاملة اتسجلت.', 'Transaction saved.']), undo: async () => { const x = await setDeleted(ids.tx, true); return x.ok && type === 'value' && asset?.priceMode === 'market' ? followMarket(asset.id) : x; }, to: lockType ? undefined : '/transactions' });
      router.push(to);
    });
  }
  const none = <><div className="note"><span>{type === 'repay' ? t(['مفيش التزام عليك تسدده.', 'You have no liability to repay.']) : t(['لسه مفيش أصل مناسب للنوع ده.', 'You have no asset that fits this type yet.'])}</span></div>
    <div className="act gap">{type === 'repay' ? <button type="button" className="btn p" onClick={() => kit.set('type', 'borrow')}>{t(['أضف التزام', 'Add a liability'])}</button> : <Link className="btn p" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link>}</div></>;
  const preview = <div className="preview" aria-live="polite"><Preview {...{ p, now, f, type, asset }} /></div>, problem = errors.form ? <p className="err" role="alert" tabIndex={-1} style={{ marginBottom: 12 }}>{errors.form}</p> : null;
  const save = <div className="act">{stepped ? <button type="button" className="btn" disabled={pending} aria-busy={pending} onClick={() => s.go(s.step - 1)}>{t(['رجوع', 'Back'])}</button> : null}<button className="btn p" disabled={pending} aria-busy={pending}>{t(pending ? ['بيتحفظ…', 'Saving…'] : editing ? ['احفظ التعديل', 'Save changes'] : ['سجّل', 'Save'])}</button><Link className="btn" href={back}>{t(['إلغاء', 'Cancel'])}</Link></div>;

  if (stepped) return <form noValidate onSubmit={submit} className="card stepform"><Steps lang={view.lang} list={asked} s={s} review={<>{preview}<details className="more" open={!!(errors.fee || errors.memo) || undefined}><summary>{t(['تفاصيل أكتر (اختياري)', 'More details (optional)'])}</summary><div className="fields two" style={{ padding: '8px 0 14px' }}>{box.fee}{box.memo}</div></details>{problem}{save}</>} />
    {missing ? none : <StepButtons lang={view.lang} s={s} />}<FormMode lang={view.lang} flat={false} set={setFlat} /></form>;
  return (
    <form noValidate onSubmit={submit}>
      {editing || lockType ? null : <div className="fields" style={{ marginBottom: 16 }}><Pick k="type" kit={kit} label={['حصل إيه؟', 'What happened?']} options={kinds} /></div>}
      {missing ? none : <>
        <div className="fields two">{Object.entries(box).map(([k, x]) => <Fragment key={k}>{x}</Fragment>)}</div>
        {preview}{problem}{save}</>}
      {ready ? null : <FormMode lang={view.lang} flat set={setFlat} />}
    </form>
  );
}

function Preview({ p, now, f, type, asset }: { p: ReturnType<typeof prepareTx>; now: Totals; f: ReturnType<typeof formatter>; type: TxType; asset?: Asset }) {
  const { t } = f, after = p.after, x = p.tx;
  if (!after || !x) return <p className="s">{t(['اكتب البيانات، وهتشوف تأثيرها هنا قبل ما تحفظ.', 'Fill this in to see the effect here before you save.'])}</p>;
  const problem = Object.values(p.errors)[0];
  if (problem) return <span className="err">{problem}</span>;
  const pos = asset && after.ledger.positions.get(asset.id)!, g = after.ledger.saleGains.get(x.id), account = p.next!.assets.find(a => a.id === x.accountId), debt = p.next!.liabilities.find(l => l.id === x.liabilityId);
  const held = after.holdings.find(h => h.asset.id === asset?.id), older = type === 'value' && pos?.entered && pos.entered.date > x.date;
  return <>
    <dl><Line t={t} k={['صافي ثروتك دلوقتي', 'Net worth now']}><Num>{f.whole(now.netWorth)}</Num></Line><Line t={t} k={['بعد الحفظ', 'After saving']}><Num>{f.whole(after.netWorth)}</Num></Line>
      {type === 'buy' && pos?.cost && pos.quantity.gt(0) && asset!.unit !== 'own' ? <Line t={t} k={['متوسط التكلفة بعدها بالجنيه', 'Average cost after, in pounds']}><Num>{f.price(pos.cost.div(pos.quantity).toDecimalPlaces(2))}</Num></Line> : null}
      {g ? <Line t={t} k={['مكسب أو خسارة البيع', 'Gain or loss on the sale']}><Gain g={g} f={f} /></Line> : null}
      {type === 'sell' && pos ? <Line t={t} k={['هيتبقى معاك', 'You will still hold']}><Num>{f.quantity(asset!, pos.quantity)}</Num> {f.unitName(asset!)}</Line> : null}
      {type === 'open' && held?.gain ? <Line t={t} k={['المكسب أو الخسارة', 'Gain or loss']}><Gain g={held.gain} of={held.position.cost} f={f} /></Line> : null}{type === 'open' && asset?.unit === 'gram' ? <PurchaseLines x={x} f={f} /> : null}
      {type === 'value' && held?.value ? <Line t={t} k={['قيمة الأصل بعدها', 'Asset value after']}><Num>{f.whole(held.value)}</Num></Line> : null}
      {account ? <Line t={t} k={[`رصيد ${account.name} بعدها`, `${account.name} after`]}><Num>{f.own(after.ledger.positions.get(account.id)!.quantity)}</Num></Line> : null}
      {debt ? <Line t={t} k={['المتبقي عليك', 'Still owed']}><Num>{f.own(after.ledger.debts.get(debt.id)!.balance)}</Num></Line> : null}</dl>
    {type === 'transfer' ? <div className="note"><span>{t(['تحويل بين حساباتك: مش فلوس جديدة ولا مكسب.', 'A move between your own accounts: not new money, and not a gain.'])}</span></div> : null}
    {older ? <div className="note warn"><span>{t([`عندك سعر أحدث يوم ${dateText(pos.entered!.date, 'ar')}، فالقيمة الحالية مش هتتغير.`, `You have a newer price from ${dateText(pos.entered!.date, 'en')}, so today’s value won’t change.`])}</span></div> : null}
    {p.twin ? <div className="note warn"><span>{t(['فيه معاملة زي دي بالظبط في نفس اليوم. اتأكد إنها مش متكررة.', 'An identical transaction exists on the same day. Check it isn’t a duplicate.'])}</span></div> : null}
  </>;
}
