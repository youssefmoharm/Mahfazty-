import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Suspense } from 'react';
import { setLook } from '@/app/actions/account';
import { Chart, type Point } from '@/components/chart';
import { Count } from '@/components/count';
import { AlertList } from '@/components/alert-list';
import { Icon } from '@/components/icons';
import { ProfitChart, marksOf } from '@/components/profit';
import { MarketRow } from '@/components/market';
import { Sources } from '@/components/sources';
import { Allocation, Dot, Gain, Num, TxRow, Wait, newest } from '@/components/ui';
import { Why } from '@/components/why';
import { SYMBOL_NAME } from '@/lib/alerts';
import { score } from '@/lib/checkup';
import { progress } from '@/lib/goals';
import { CARDS, COMFORT, columns, readHome, rowsToFill, type CardKey } from '@/lib/home';
import { CATEGORY, CURRENCY, dateText, shiftDay, type Pair } from '@/lib/i18n';
import { steps } from '@/lib/steps';
import { D, changeSince, rateOf, snapshotNear } from '@/lib/ledger';
import type { Market, Snapshot } from '@/lib/types';
import { weekText } from '@/lib/week';
import { whyAssets, whyChange, whyDebts, whyHeld, whyIncome, whySold, whyWorth } from '@/lib/why';
import { requirePerson } from '@/server/auth';
import { openAlerts } from '@/server/alerts';
import { openBook } from '@/server/book';
import { asJob, asPerson } from '@/server/db';
import { locale } from '@/server/locale';
import { openHistory } from '@/server/history';
import { loadBefore } from '@/server/store/market';
import { loadCheckup } from '@/server/store/checkup';
import { loadGoals } from '@/server/store/goals';
import { openSchedule } from '@/server/schedule';
import { weeksOf } from '@/server/week';
import { titled } from '@/server/title';

// Needed once in a lifetime, so nobody downloads it after their first asset.
const Guide = dynamic(() => import('@/components/guide').then(m => m.Guide));
export const generateMetadata = titled(['نظرة عامة', 'Overview']);

export default async function Overview({ searchParams }: { searchParams: Promise<{ first?: string }> }) {
  const [book, [checkup, goals]] = await Promise.all([openBook(), requirePerson().then(p => asPerson(p.id, async q => [await loadCheckup(q, p.id), await loadGoals(q, p.id)] as const))]), { comfort } = await locale(), { person, portfolio, snapshots, totals, f, view, today, market } = book, { t } = f;
  const live = portfolio.transactions.filter(x => !x.deletedAt), fresh = !live.length;
  const hello = <div className="hello"><p>{person.profile.name ? `${t(['أهلًا يا', 'Hello,'])} ${person.profile.name}` : t(['أهلًا بيك', 'Hello'])}</p><span className="s">{dateText(today, view.lang)}{fresh ? null : <> · <Link className="link" href="/overview/edit">{t(['رتّب الصفحة', 'Arrange'])}</Link></>}</span></div>;
  if (fresh) return <>{hello}<h1>{t(['نبدأ بأول أصل', 'Let’s start with your first asset'])}</h1><p className="s mb">{t(['محفظتك فاضية. 3 خطوات، أقل من دقيقة، وصافي ثروتك يظهر هنا.', 'Your portfolio is empty. Three steps, under a minute, and your net worth appears here.'])}</p><Guide market={market} portfolio={portfolio} view={view} today={today} /></>;

  // A day that left a holding out cannot be compared fairly with one that did not.
  const whole = snapshots.filter(s => !s.missing.length && s.date < today), comparable = !totals.missing.length;
  const periods: [Pair, Snapshot | null][] = [
    [['من إمبارح', 'Since yesterday'], snapshotNear(whole, shiftDay(today, -1), 0)], [['آخر أسبوع', 'Past week'], snapshotNear(whole, shiftDay(today, -7), 2)],
    [['آخر شهر', 'Past month'], snapshotNear(whole, shiftDay(today, -30), 5)], [['من أول السنة', 'Year to date'], snapshotNear(whole, `${Number(today.slice(0, 4)) - 1}-12-31`, 10)], [['من أول سجل', 'Since the first record'], whole[0] ?? null],
  ];
  const changes = comparable ? periods.flatMap(([n, s]) => (s ? [[n, changeSince(s, totals), s] as const] : [])) : [], main = changes.find(([n]) => n[1] === 'Past month') ?? changes[changes.length - 1];

  // Each past day is shown in the base currency at that day's own rate.
  const point = (date: string, pounds: string, prices: Snapshot['prices']): Point[] => {
    const rate = view.base === 'EGP' ? new D(1) : prices[view.base] ? new D(prices[view.base]!) : null;
    if (!rate) return [];
    const v = new D(pounds).div(rate);
    return [{ date, value: view.hide ? 0 : v.toNumber(), label: view.hide ? '••••' : `${v.lt(0) ? '−' : ''}${v.abs().toNumber().toLocaleString('en-US', { maximumFractionDigits: 0 })} ${f.unit}` }];
  };
  const nowPrices = Object.fromEntries(Object.entries(market as Market).map(([k, m]) => [k, m.price]));
  const points = [...whole.flatMap(s => point(s.date, s.netWorth, s.prices)), ...(comparable && (view.base === 'EGP' || rateOf(view.base, market)) ? point(today, totals.netWorth.toFixed(2), nowPrices) : [])];
  const facts = { totals, portfolio, market, f }, lang = view.lang, cats = [...totals.byCategory].filter(([, v]) => v.gt(0)).sort((a, b) => b[1].cmp(a[1]));

  const head = (k: CardKey, href?: string, link?: Pair) => <div className="ghead mb"><h2>{t(CARDS[k].name)}</h2>{href ? <Link className="back" href={href}>{t(link!)}</Link> : null}</div>;
  // Only the cards someone shows are worked out, so a shorter page is also a faster one. The slower ones arrive after the net worth is already on screen.
  const cards: Record<CardKey, () => React.ReactNode | Promise<React.ReactNode>> = {
    next: () => { const now = todo.find(x => !x.done)!, n = todo.filter(x => x.done).length; return <><div className="ghead mb"><h2>{t(CARDS.next.name)}</h2><span className="s"><Num>{n} / {todo.length}</Num></span></div><div className="meter" role="img" aria-label={t([`خلصت ${n} من ${todo.length}`, `${n} of ${todo.length} done`])}><i style={{ width: `${(n / todo.length) * 100}%` }} /></div>
      <ol className="todos">{todo.map(x => <li key={x.key} className={x.done ? 'done' : undefined}><span className="tick" aria-hidden="true">{x.done ? <Icon n="check" size={16} /> : null}</span><div><b>{t(x.name)}</b>{x.done ? <span className="sr"> {t(['تم', 'Done'])}</span> : null}{x === now ? <><p className="s">{t(x.why)}</p><Link className="btn p" href={x.href}>{t(x.go)}</Link></> : null}</div></li>)}</ol></>; },
    week: () => { const [w] = weeksOf(book, 1); return <>{head('week', '/week', ['التفاصيل', 'Details'])}{w ? <div className="telling">{weekText(w, portfolio, f).map(x => <p key={x}>{x}</p>)}</div> : <p className="s">{totals.missing.length ? t(['فيه أصل من غير سعر، فمش هنقدر نقارن الأسبوع.', 'Something has no price, so this week cannot be compared.']) : t(['أول ملخص هيظهر من تاني يوم، بعد أول سجل يومي.', 'The first summary appears from the second day, after the first daily record.'])}</p>}</>; },
    alerts: async () => { const alerts = await openAlerts(); return <><div className="ghead"><h2>{t(CARDS.alerts.name)}</h2>{alerts.length > 3 ? <Link className="back" href="/alerts">{t([`كل التنبيهات (${alerts.length})`, `See all (${alerts.length})`])}</Link> : null}</div>{alerts.length ? <AlertList list={alerts.slice(0, 3)} t={t} /> : <p className="s">{t(['مفيش حاجة مطلوبة منك.', 'Nothing to do.'])}</p>}</>; },
    health: () => { const s = score(checkup, totals, f); return <>{head('health', '/checkup', s ? ['التفاصيل', 'Details'] : ['ابدأ', 'Start'])}{s ? <><div className="scorehead"><p className="total"><Num>{s.points}</Num> <span className="s">{t(['من 100', 'out of 100'])}</span></p><b className="s">{t(s.level)}</b></div><div className="meter" role="img" aria-label={t([`${s.points} من 100`, `${s.points} out of 100`])}><i style={{ width: `${s.points}%` }} /></div><p className="s">{t(s.step.text)}</p></> : <p className="s">{t(['سؤال واحد عن مصروفك، وتعرف فلوسك تكفيك كام شهر ودرجتك كام.', 'One question about your spending tells you how many months your money lasts, and your score.'])}</p>}</>; },
    split: () => <><h2>{t(CARDS.split.name)}</h2>{totals.totalAssets.gt(0) ? <Allocation totals={totals} /> : <p className="s">{t(['لسه مفيش أصول.', 'No assets yet.'])}</p>}{cats.map(([k, v]) => <div className="row" key={k}><Dot c={k} /><Link href={`/assets?type=${k}`}>{t(CATEGORY[k])}</Link><b><Num>{f.percent(v.div(totals.totalAssets).times(100), 0)}</Num></b><span className="v n" style={{ width: 'auto', minWidth: 80 }}>{f.whole(v)}</span></div>)}</>,
    profit: async () => { const past = await openHistory(); return <>{head('profit', '/analytics', ['شوف التحليلات', 'See analytics'])}<ProfitChart book={book} days={past.days} list={past.all} title={['مكسبك أو خسارتك في كل أصولك', 'Gain or loss on all your assets']} /><p className="s">{t(['كل أصولك مع بعض من يوم ما اشتريتها، بأسعار كل يوم. اللي سعره بإيدك محسوب على آخر سعر كتبته.', 'All your assets together since you bought them, at each day’s prices. The ones you price yourself use the last price you entered.'])}{past.left.length ? ` ${t(['مش محسوب لأن سعر شراه ناقص: ', 'Left out because what you paid is missing: '])}${past.left.map(a => a.name).join(t(['، ', ', ']))}.` : ''}</p></>; },
    gains: () => <><h2>{t(CARDS.gains.name)}</h2><dl><dt>{t(['على اللي لسه معاك', 'On what you still hold'])}</dt><dd><Why why={whyHeld(facts)} lang={lang}><Gain g={totals.unrealised} of={totals.knownCost} f={f} /></Why></dd><dt>{t(['من اللي بعته', 'From sales'])}</dt><dd><Why why={whySold(facts)} lang={lang}><Gain g={totals.realised} f={f} /></Why></dd><dt>{t(['أرباح وفوايد استلمتها', 'Income received'])}</dt><dd><Why why={whyIncome(facts)} lang={lang}><Num>{f.whole(totals.income)}</Num></Why></dd></dl>{totals.holdings.some(h => h.position.cost === null && h.asset.currency + h.asset.category !== 'EGPcash') ? <p className="s mt-s">{t(['الأصول اللي ماكتبتش تكلفتها مش داخلة في الحساب ده.', 'Assets without a cost are not part of this.'])}</p> : null}</>,
    recent: () => <><div className="ghead"><h2>{t(CARDS.recent.name)}</h2><Link className="back" href="/transactions">{t(['كل المعاملات', 'See all'])}</Link></div>{newest(live).slice(0, rowsToFill(split.map(c => c.map(x => x.key)), cats.length)).map(x => <TxRow key={x.id} x={x} p={portfolio} f={f} totals={totals} />)}</>,
    prices: async () => { const before = await asJob(loadBefore), rows = ([['gold', '875', ['دهب عيار 21', 'Gold 21K']], ['USD', undefined, SYMBOL_NAME.USD], ['EUR', undefined, SYMBOL_NAME.EUR]] as const).filter(([s]) => market[s]); return <><div className="ghead"><h2>{t(CARDS.prices.name)}</h2><Link className="back" href="/markets">{t(['كل الأسعار', 'All prices'])}</Link></div>{rows.length ? rows.map(([s, fineness, name]) => <MarketRow key={s} symbol={s} fineness={fineness} name={name} m={market[s]!} before={before[s]} f={f} />) : <p className="s">{t(['لسه مفيش أسعار محفوظة.', 'No prices are stored yet.'])}</p>}</>; },
    goals: () => { return <><div className="ghead mb"><h2>{t(CARDS.goals.name)}</h2><Link className="back" href="/goals">{goals.length ? t(['كل الأهداف', 'All goals']) : t(['أضف هدف', 'Add a goal'])}</Link></div>{goals.length ? goals.slice(0, 4).map(g => { const p = progress(g, totals, market, today), n = p.percent?.toDecimalPlaces(p.percent.lt(10) ? 1 : 0, 1).toFixed(); return <div key={g.id}><div className="head"><b>{g.name}</b>{n ? <b className="n">{n}%</b> : null}</div>{n ? <div className="meter" role="img" aria-label={`${g.name}: ${n}%`}><i style={{ width: `${p.percent!.toFixed(2)}%` }} /></div> : <p className="s">{t(['مفيش سعر لعملة الهدف دلوقتي.', 'There is no rate for this goal’s currency right now.'])}</p>}</div>; }) : <p className="s">{t(['حدد مبلغ واختار أصولك اللي بتحوّش بيها، وهنقولك وصلت لفين.', 'Set an amount, choose the assets you save in, and see how close you are.'])}</p>}</>; },
    soon: async () => { const list = (await openSchedule()).until(shiftDay(today, 90)).slice(0, 4); return <><div className="ghead"><h2>{t(CARDS.soon.name)}</h2><Link className="back" href="/calendar">{t(['التقويم', 'Calendar'])}</Link></div>{list.length ? list.map(e => <Link className="item" key={e.key} href={e.href}><b>{t(e.title)}</b><b>{e.amount ? <><Num>{e.way === 1 ? '+' : e.way === -1 ? '−' : ''}{f.own(e.amount)}</Num> {t(CURRENCY[e.currency])}</> : null}</b><span className="s">{dateText(e.date, lang)}</span><span className="s">{e.late ? t(['ميعاده جه', 'Due']) : null}</span></Link>) : <p className="s">{t(['مفيش مواعيد في الـ 3 شهور الجاية.', 'Nothing is due in the next 3 months.'])}</p>}</>; },
  };
  // The steps leave the page once they are done, and until then the check-up is one of them and needs no card of its own.
  const todo = steps({ totals, checkup, goals }), started = readHome(person.profile.home), left = started.some(s => s.key === 'next' && s.on) && todo.some(x => !x.done);
  // The comfort mode keeps to what needs doing and what there is.
  const split = columns(started.filter(s => (!comfort || COMFORT.includes(s.key)) && (s.key !== 'next' || left) && !(s.key === 'health' && left && checkup.monthly === null))), Card = async ({ k }: { k: CardKey }) => cards[k]();

  return <>
    {hello}
    {(await searchParams).first && live.length === 1 ? <div className="note mb first"><span><b>{t(['تمام، أول أصل اتسجل.', 'Done, your first asset is recorded.'])}</b> {t(['صافي ثروتك تحت، ودوس على أي رقم تحته نقط تشوف اتحسب إزاي. الخطوة الجاية: ', 'Your net worth is below. Tap any figure with dots under it to see how it was worked out. Next: '])}<Link className="link" href="/assets/new">{t(['ضيف أصل تاني', 'add another asset'])}</Link>{t(['، أو ', ', or '])}<Link className="link" href="/transactions/new?type=borrow">{t(['سجّل اللي عليك', 'record what you owe'])}</Link>.</span></div> : null}
    <section className={`hero panel worth${comfort ? ' alone' : ''}`}><div className="worthnow"><div><form action={setLook} className="labrow"><h1 className="lab">{t(['صافي ثروتك', 'Net worth'])}</h1><button className="iconbtn" name="hide" value={view.hide ? 'off' : 'on'} aria-label={view.hide ? t(['اظهر المبالغ', 'Show amounts']) : t(['اخفي المبالغ', 'Hide amounts'])}><Icon n={view.hide ? 'eyeoff' : 'eye'} size={20} /></button></form><div className="big"><Why why={whyWorth(facts)} lang={lang}><Count>{f.whole(totals.netWorth)}</Count></Why> <small>{f.unit}</small></div>
      {main ? <><p><Why why={whyChange(facts, main[0], main[1], main[2])} lang={lang}><Gain g={main[1].total} f={f} /></Why> {t(main[0])}</p><p className="s"><Num>{f.signed(main[1].added)}</Num> {t(['فلوس أضفتها أو سحبتها', 'you added or took out'])}{t(['، ', ', '])}<Num>{f.signed(main[1].rest)}</Num> {t(['من السوق والأرباح', 'from the market and income'])}</p></>
        : <p className="s">{t(['التغيير هيظهر من تاني يوم، بعد أول لقطة يومية.', 'Changes appear from the second day, after the first daily record.'])}</p>}</div>
      <div className="tot"><div className="s">{t(['إجمالي أصولك', 'Total assets'])}<b><Why why={whyAssets(facts)} lang={lang}><Num>{f.whole(totals.totalAssets)}</Num></Why></b></div><div className="s">{t(['إجمالي التزاماتك', 'Total liabilities'])}<b><Why why={whyDebts(facts)} lang={lang}><Num>{f.whole(totals.totalLiabilities.neg())}</Num></Why></b></div></div></div>
      {comfort ? null : <div className="worthchart">{points.length ? <Chart points={points} today={today} lang={lang} hide={view.hide} marks={marksOf(book)} /> : <p className="s">{t(['مفيش يوم مكتمل الأسعار لسه.', 'No day has complete prices yet.'])}</p>}{points.length === 1 ? <p className="s">{t(['بنسجل لقطة كل يوم. الأيام اللي قبل ما تبدأ مش بنخمّنها.', 'One record is kept each day. Days before you started are never guessed.'])}</p> : null}</div>}
      {changes.length && !comfort ? <div className="changes">{changes.map(([n, c, from]) => <div key={n[1]}><span className="s">{t(n)}</span><b><Why why={whyChange(facts, n, c, from)} lang={lang}><Gain g={c.total} of={c.percent ? new D(c.total).div(c.percent).times(100) : null} f={f} /></Why></b></div>)}</div> : null}</section>
    {totals.missing.length ? <div className="note warn mb"><span>{t(['مش محسوب في الإجمالي لأن مالوش سعر: ', 'Left out of the total because there is no price: '])}{totals.missing.map(m => m.name).join(t(['، ', ', ']))}</span></div> : null}
    {split.flat().length ? <div className="cols home">{split.map((list, i) => <div className="stack" key={i}>{list.map(({ key, at }) => <section className="card" key={key} data-card={key} style={{ order: at }}><Suspense fallback={<><h2>{t(CARDS[key].name)}</h2><Wait lang={lang} /></>}><Card k={key} /></Suspense></section>)}</div>)}</div>
      : <section className="card mb"><p className="s">{t(['خبّيت كل الكروت. ', 'You have hidden every card. '])}<Link className="link" href="/overview/edit">{t(['رتّب الصفحة', 'Arrange'])}</Link></p></section>}
    <Sources book={book} />
  </>;
}
