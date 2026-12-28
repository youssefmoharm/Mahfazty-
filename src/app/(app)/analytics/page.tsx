import type { Metadata } from 'next';
import Link from 'next/link';
import { ProfitChart, WorthChart } from '@/components/profit';
import { Sources } from '@/components/sources';
import { Allocation, Dot, Empty, Gain, Num } from '@/components/ui';
import { Why } from '@/components/why';
import { CATEGORY, CURRENCY, dateText, shiftDay, type Pair } from '@/lib/i18n';
import type { DayPoint } from '@/lib/history';
import { D, type Valued } from '@/lib/ledger';
import type { Category } from '@/lib/types';
import { whyEver, whyHeld, whyIncome, whySold, whySum } from '@/lib/why';
import { openBook } from '@/server/book';
import { openHistory } from '@/server/history';

export const metadata: Metadata = { title: 'التحليلات' };
const PERIODS: [string, Pair, number][] = [['1m', ['شهر', '1M'], 30], ['3m', ['3 شهور', '3M'], 91], ['6m', ['6 شهور', '6M'], 182], ['1y', ['سنة', '1Y'], 365], ['all', ['من الأول', 'Since the start'], 0]];
const ZERO = new D(0), before = (list: DayPoint[], d: string) => list.filter(p => p.date <= d).at(-1);

/** Bars either side of a zero line. Each row always carries its name and signed value. */
function Bars({ rows }: { rows: { key: string; name: React.ReactNode; v: D; text: React.ReactNode }[] }) {
  const top = rows.reduce((m, r) => (r.v.abs().gt(m) ? r.v.abs() : m), new D(1));
  return <>{rows.map(r => <div className="sbar" key={r.key}><span>{r.name}</span><span className="track" aria-hidden="true"><i className={r.v.lt(0) ? 'minus' : 'plus'} style={{ width: `${r.v.abs().div(top).times(50).toFixed(2)}%` }} /></span><span>{r.text}</span></div>)}</>;
}

export default async function Analytics({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const book = await openBook(), { totals, f, view, today } = book, { t } = f, facts = { totals, portfolio: book.portfolio, market: book.market, f }, past = await openHistory(), { from } = await searchParams, comma = t(['، ', ', ']);
  const h1 = <h1>{t(['التحليلات', 'Analytics'])}</h1>;
  if (!totals.holdings.length) return <><div className="mb">{h1}</div><Empty title={t(['لسه مفيش حاجة نحللها', 'Nothing to analyse yet'])} text={t(['التحليلات بتبدأ من أول أصل تسجله.', 'Analytics start with the first asset you record.'])}><Link className="btn p" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link></Empty></>;

  const period = PERIODS.find(p => p[0] === from) ?? PERIODS[4]!, all = past.all, now = all.at(-1), starts = period[2] ? shiftDay(today, -period[2]) : '';
  // Before the first purchase there was nothing: no money in, and nothing it was worth.
  const start = (starts && before(all, starts)) || null, was = { value: start?.value ?? ZERO, paid: start?.paid ?? ZERO, profit: start?.profit ?? ZERO };
  const added = now ? now.paid.minus(was.paid) : ZERO, market = now ? now.profit.minus(was.profit) : ZERO;
  const byKind = new Map<Category, D>();
  for (const [id, list] of past.assets) { const kind = totals.holdings.find(h => h.asset.id === id)!.asset.category, x = list.at(-1)!.profit.minus((starts && before(list, starts)?.profit) || 0); byKind.set(kind, (byKind.get(kind) ?? ZERO).plus(x)); }
  // A gain made before an undated asset was recorded lands on the day it was recorded.
  const undated = totals.holdings.filter(h => past.assets.has(h.asset.id) && !h.asset.acquiredOn);
  const step = (n: string, v: React.ReactNode) => <div><dt>{n}</dt><dd>{v}</dd></div>;

  const held = totals.holdings.filter(h => h.value?.gt(0)).sort((a, b) => b.value!.cmp(a.value!)), rated = [...past.assets].map(([id, list]) => { const h = totals.holdings.find(x => x.asset.id === id)!; return { h, v: list.at(-1)!.profit }; }).sort((a, b) => b.v.cmp(a.v));
  const fees = totals.holdings.reduce((s, h) => s.plus(h.position.fees), ZERO), kinds = [...totals.byCategory].filter(([, v]) => v.gt(0)).sort((a, b) => b[1].cmp(a[1])), part = (v: D) => <Num>{f.percent(v.div(totals.totalAssets).times(100))}</Num>;
  const group = (h: Valued) => (h.asset.category === 'gold' || h.asset.category === 'silver' ? 'metal' : h.asset.currency), exposure = [...held.reduce((m, h) => m.set(group(h), (m.get(group(h)) ?? ZERO).plus(h.value!)), new Map<string, D>())].sort((a, b) => b[1].cmp(a[1]));
  const cash = held.filter(h => h.asset.category === 'cash').reduce((s, h) => s.plus(h.value!), ZERO), three = held.slice(0, 3), fact = (n: string, s: string, v: D) => <div className="item"><b>{n}</b><b>{part(v)}</b><span className="s">{s}</span></div>;
  return <>
    <div className="hero"><div>{h1}<p className="s">{t(['فلوسك راحت فين، وكسبت كام من السوق.', 'Where your money went, and what the market added.'])}</p></div></div>
    <div className="cards">
      {now ? <section className="card wide"><h2>{t(['الفلوس اللي حطيتها قصاد مكسب السوق', 'Money you put in, and what the market did'])}</h2>
        <div className="ranges" role="group" aria-label={t(['الفترة', 'Period'])}>{PERIODS.map(([k, n]) => <Link key={k} className="pill" href={`/analytics?from=${k}`} scroll={false} aria-current={k === period[0] ? 'true' : undefined}>{t(n)}</Link>)}</div>
        <dl className="steps">{step(start ? `${t(['قيمة أصولك يوم ', 'Worth on '])}${dateText(start.date, view.lang)}` : t(['قبل أول أصل', 'Before your first asset']), <Num>{f.whole(was.value)}</Num>)}{step(t(['فلوس أضفتها أو سحبتها', 'Money added or taken out']), <Num>{f.signed(added)}</Num>)}{step(t(['مكسب أو خسارة السوق', 'Market gain or loss']), <Why lang={view.lang} why={whySum(facts, ['مكسب أو خسارة السوق', 'Market gain or loss'], ['قيمة أصولك دلوقتي، ناقص قيمتها في أول الفترة، وناقص الفلوس اللي دخلت أو خرجت.', 'What your assets are worth now, minus their worth at the start of the period and the money that went in or out.'], [[['قيمتها دلوقتي', 'Worth now'], f.whole(now.value)], [['ناقص قيمتها في الأول', 'Minus worth at the start'], f.whole(was.value.neg())], [['ناقص اللي أضفته أو سحبته', 'Minus money added or taken out'], f.signed(added.neg())], [['مكسب أو خسارة السوق', 'Market gain or loss'], f.signed(market)]])}><Gain g={market} f={f} /></Why>)}{step(t(['قيمتها دلوقتي', 'Worth now']), <Num>{f.whole(now.value)}</Num>)}</dl>
        <p className="s" style={{ marginTop: 10 }}>{t(['محسوب على الأصول اللي ليها سعر وتكلفة، من غير النقد بالجنيه والالتزامات. المصنعية داخلة في الفلوس اللي حطيتها.', 'Covers assets with a price and a cost, without cash in pounds or liabilities. Making charges are part of the money you put in.'])}{past.left.length ? ` ${t(['مش محسوب لأن سعر شراه ناقص: ', 'Left out because what you paid is missing: '])}${past.left.map(a => a.name).join(comma)}.` : ''}{undated.length ? ` ${t(['من غير تاريخ شرا، فمكسبها كله ظاهر من يوم ما سجلتها: ', 'No purchase date, so the whole gain appears on the day you recorded it: '])}${undated.map(h => h.asset.name).join(comma)}.` : ''}</p></section> : null}
      {now ? <><section className="card"><h2>{t(['كسبان ولا خسران مع الوقت', 'Up or down over time'])}</h2><ProfitChart book={book} days={past.days} list={all} title={['مكسبك أو خسارتك في كل أصولك', 'Gain or loss on all your assets']} /></section>
        <section className="card"><h2>{t(['قيمة أصولك وفلوسك اللي فيها', 'What your assets are worth, and your money in them'])}</h2><WorthChart book={book} days={past.days} list={all} /><p className="s">{t(['الفرق بين الخطين هو مكسبك أو خسارتك.', 'The space between the lines is your gain or loss.'])}</p></section></> : null}
      <div className="stack">
      {rated.length ? <section className="card"><h2>{t(['أداء كل أصل من يوم ما اشتريته', 'How each asset did since you bought it'])}</h2><Bars rows={rated.map(({ h, v }) => ({ key: h.asset.id, name: <Link href={`/assets/${h.asset.id}`} style={{ textDecoration: 'underline', textUnderlineOffset: 4 }}>{h.asset.name}</Link>, v, text: <Why why={whyEver(facts, h, v)} lang={view.lang}><Gain g={v} of={h.position.cost} f={f} /></Why> }))} />
        <dl style={{ marginTop: 16 }}><dt>{t(['على اللي لسه معاك', 'On what you still hold'])}</dt><dd><Why why={whyHeld(facts)} lang={view.lang}><Gain g={totals.unrealised} of={totals.knownCost} f={f} /></Why></dd><dt>{t(['من اللي بعته', 'From sales'])}</dt><dd><Why why={whySold(facts)} lang={view.lang}><Gain g={totals.realised} f={f} /></Why></dd><dt>{t(['أرباح وفوايد استلمتها', 'Income received'])}</dt><dd><Why why={whyIncome(facts)} lang={view.lang}><Num>{f.whole(totals.income)}</Num></Why></dd>{fees.gt(0) ? <><dt>{t(['مصاريف', 'Fees'])}</dt><dd><Num>{f.whole(fees.neg())}</Num></dd></> : null}</dl></section> : null}
      {byKind.size ? <section className="card"><h2>{t([`مكسب كل نوع: ${period[1][0]}`, `Gain of each kind: ${period[1][1]}`])}</h2><Bars rows={[...byKind].sort((a, b) => b[1].cmp(a[1])).map(([k, v]) => ({ key: k, name: t(CATEGORY[k]), v, text: <Gain g={v} f={f} /> }))} /><p className="s" style={{ marginTop: 10 }}>{t(['من غير الفلوس اللي دخلت أو خرجت.', 'Money moved in or out is not counted.'])}</p></section> : null}
      </div><div className="stack">
      {kinds.length ? <section className="card"><h2>{t(['توزيع أصولك', 'How your assets are split'])}</h2><Allocation totals={totals} />{kinds.map(([k, v]) => <div className="row" key={k}><Dot c={k} /><Link href={`/assets?type=${k}`}>{t(CATEGORY[k])}</Link><b>{part(v)}</b><span className="v n" style={{ width: 'auto', minWidth: 80 }}>{f.whole(v)}</span></div>)}</section> : null}
      {held.length ? <section className="card"><h2>{t(['أصولك مركّزة فين؟', 'Where is your wealth concentrated?'])}</h2>{fact(t(['أكبر أصل', 'Largest asset']), held[0]!.asset.name, held[0]!.value!)}{three.length > 2 ? fact(t(['أكبر 3 أصول مع بعض', 'Three largest together']), three.map(h => h.asset.name).join(comma), three.reduce((s, h) => s.plus(h.value!), ZERO)) : null}{fact(t(['نقد تقدر تستخدمه على طول', 'Cash you can use right away']), t(['كل العملات', 'All currencies']), cash)}
        <h3 className="gap">{t(['بأنهي عملة؟', 'In which currency?'])}</h3>{exposure.map(([k, v]) => <div className="row" key={k}><i className="dot" style={{ background: k === 'metal' ? 'var(--chart-gold)' : 'var(--text-muted)' }} /><span>{k === 'metal' ? t(['دهب وفضة', 'Gold and silver']) : t(CURRENCY[k as 'EGP'])}</span><b>{part(v)}</b><span className="v n" style={{ width: 'auto', minWidth: 80 }}>{f.whole(v)}</span></div>)}
        <div className="note"><span>{t(['دي أرقام عن وضعك الحالي، مش نصيحة استثمار.', 'These figures describe where you stand. They are not investment advice.'])}</span></div></section> : null}
      </div>
    </div>
    <Sources book={book} />
  </>;
}
