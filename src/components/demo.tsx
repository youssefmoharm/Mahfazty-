'use client';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { demoPortfolio, weekAgo } from '@/lib/demo';
import type { Prepared } from '@/lib/entry';
import { formatter, type View } from '@/lib/format';
import { CATEGORY, CURRENCY, shiftDay, tr, type Lang } from '@/lib/i18n';
import { calculate, isPound, rateOf, snapshot } from '@/lib/ledger';
import { CURRENCIES, type Currency, type Market } from '@/lib/types';
import { weekBetween, weekText } from '@/lib/week';
import { partsOf } from '@/lib/what-if';
import { whyAssets, whyDebts, whyGain, whyValue, whyWorth } from '@/lib/why';
import { Guide } from './guide';
import { Allocation, Dot, Gain, Num } from './ui';
import { WhatIf } from './what-if';
import { Why } from './why';

/** The app's own calculations on a made-up portfolio. Everything stays in this page and is gone when it closes. */
export function Demo({ market, today, lang }: { market: Market; today: string; lang: Lang }) {
  const t = tr(lang), first = useMemo(() => demoPortfolio(today, lang), [today, lang]), [portfolio, setPortfolio] = useState(first), [base, setBase] = useState<Currency>('EGP'), [adding, setAdding] = useState(false), [said, say] = useState(''), top = useRef<HTMLDivElement>(null);
  const view: View = { lang, base, rate: rateOf(base, market)?.toFixed() ?? '1', hide: false }, f = formatter(view), totals = useMemo(() => calculate(portfolio, market), [portfolio, market]), facts = { totals, portfolio, market, f };
  const week = weekBetween(snapshot(portfolio, weekAgo(market), shiftDay(today, -7)), snapshot(portfolio, market, today)), changed = portfolio !== first;
  const keep = (p: Prepared) => { setPortfolio(p.next!); setAdding(false); say(t([`«${p.asset!.name}» اتضاف، والأرقام كلها اتحدّثت.`, `“${p.asset!.name}” was added and every figure was updated.`])); top.current?.scrollIntoView({ block: 'start' }); };
  return <div className="demo" ref={top}>
    <section className="panel hero"><div><h2 className="lab">{t(['صافي الثروة', 'Net worth'])}</h2><div className="big"><Why why={whyWorth(facts)} lang={lang}><Num>{f.whole(totals.netWorth)}</Num></Why> <small>{f.unit}</small></div><p className="s">{t(['دوس على أي رقم تحته نقط تشوف اتحسب إزاي.', 'Tap any figure with dots under it to see how it was worked out.'])}</p></div>
      <div className="tot"><div className="s">{t(['إجمالي الأصول', 'Total assets'])}<b><Why why={whyAssets(facts)} lang={lang}><Num>{f.whole(totals.totalAssets)}</Num></Why></b></div><div className="s">{t(['إجمالي الالتزامات', 'Total liabilities'])}<b><Why why={whyDebts(facts)} lang={lang}><Num>{f.whole(totals.totalLiabilities.neg())}</Num></Why></b></div></div>
      <div className="act"><button type="button" className="btn p" aria-expanded={adding} onClick={() => setAdding(!adding)}>{t(['جرّب تضيف أصل', 'Try adding an asset'])}</button>{changed ? <button type="button" className="btn" onClick={() => { setPortfolio(first); say(t(['رجعنا للمثال الأصلي.', 'Back to the original example.'])); }}>{t(['رجّع المثال', 'Reset the example'])}</button> : null}
        <label className="basepick"><span>{t(['العملة', 'Currency'])}</span><select value={base} onChange={e => setBase(e.target.value as Currency)}>{CURRENCIES.filter(c => c === 'EGP' || market[c]).map(c => <option key={c} value={c}>{t(CURRENCY[c])}</option>)}</select></label></div></section>
    <p role="status" className={said ? 'good' : 'sr'}>{said}</p>
    {adding ? <Guide market={market} portfolio={portfolio} view={view} today={today} keep={keep} /> : null}
    <div className="cards">
      <section className="card"><h2>{t(['اللي عندك', 'What you own'])}</h2><Allocation totals={totals} />{totals.holdings.map(h => <div className="item" key={h.asset.id}><b><Dot c={h.asset.category} /> {h.asset.name}</b><b><Why why={whyValue(facts, h)} lang={lang}><Num>{h.value ? f.whole(h.value) : '—'}</Num></Why></b><span className="s">{isPound(h.asset) ? t(CATEGORY[h.asset.category]) : <><Num>{f.quantity(h.asset, h.position.quantity)}</Num> {f.unitName(h.asset)}</>}</span><span className="s">{h.gain ? <Why why={whyGain(facts, h)} lang={lang}><Gain g={h.gain} of={h.position.cost} f={f} /></Why> : null}</span></div>)}</section>
      <section className="card"><h2>{t(['ملخص الأسبوع', 'Weekly summary'])}</h2><div className="telling">{weekText(week, portfolio, f).map(s => <p key={s}>{s}</p>)}</div><p className="s gap">{t(['في المثال ده أسعار الأسبوع اللي فات مفترضة. في حسابك بتيجي من سجلك اليومي.', 'Last week’s prices are made up here. In your account they come from your daily record.'])}</p></section>
    </div>
    <h2 className="part">{t(['ماذا لو؟', 'What if?'])}</h2><p className="s">{t(['حرّك الدهب أو الدولار وشوف الثروة هتبقى كام.', 'Move gold or the dollar and see what the net worth would be.'])}</p>
    <WhatIf parts={partsOf(totals, portfolio, market)} view={view} />
    <section className="card enter"><h2>{t(['عجبتك؟ ابدأ بأرقامك', 'Like it? Start with your own figures'])}</h2><p className="s">{t(['المثال ده مش هيتنقل لحسابك. هتبدأ بمحفظة فاضية، وأول أصل بياخد أقل من دقيقة.', 'This example does not carry over. You start with an empty portfolio, and the first asset takes under a minute.'])}</p><div className="act"><Link className="btn p" href="/sign-up">{t(['اعمل حساب', 'Create an account'])}</Link><Link className="btn" href="/">{t(['اعرف أكتر', 'Learn more'])}</Link></div></section>
  </div>;
}
