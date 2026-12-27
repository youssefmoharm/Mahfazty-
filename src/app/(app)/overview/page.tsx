import type { Metadata } from 'next';
import Link from 'next/link';
import { Categories } from '@/components/categories';
import { Chart, type Point } from '@/components/chart';
import { AlertList } from '@/components/alert-list';
import { ProfitChart } from '@/components/profit';
import { Sources } from '@/components/sources';
import { Allocation, Dot, Gain, Num, TxRow, newest } from '@/components/ui';
import { CATEGORY, dateText, shiftDay, type Pair } from '@/lib/i18n';
import { D, changeSince, rateOf, snapshotNear } from '@/lib/ledger';
import type { Market, Snapshot } from '@/lib/types';
import { openAlerts } from '@/server/alerts';
import { openBook } from '@/server/book';
import { openHistory } from '@/server/history';

export const metadata: Metadata = { title: 'نظرة عامة' };

export default async function Overview() {
  const book = await openBook(), { person, portfolio, snapshots, totals, f, view, today, market } = book, { t } = f;
  const hello = <div className="hello"><p>{person.profile.name ? `${t(['أهلًا يا', 'Hello,'])} ${person.profile.name}` : t(['أهلًا بيك', 'Hello'])}</p><span className="s">{dateText(today, view.lang)}</span></div>;
  const live = portfolio.transactions.filter(x => !x.deletedAt);
  if (!live.length) return <>{hello}<h1>{t(['أول أصل هتسجله إيه؟', 'What will you record first?'])}</h1><p className="s mb">{t(['محفظتك فاضية. صافي ثروتك هيظهر هنا من أول أصل.', 'Your portfolio is empty. Your net worth appears here from the first asset.'])}</p><Categories t={t} /></>;

  // A day that left a holding out cannot be compared fairly with one that did not.
  const whole = snapshots.filter(s => !s.missing.length && s.date < today), comparable = !totals.missing.length;
  const periods: [Pair, Snapshot | null][] = [
    [['من إمبارح', 'Since yesterday'], snapshotNear(whole, shiftDay(today, -1), 0)], [['آخر أسبوع', 'Past week'], snapshotNear(whole, shiftDay(today, -7), 2)],
    [['آخر شهر', 'Past month'], snapshotNear(whole, shiftDay(today, -30), 5)], [['من أول السنة', 'Year to date'], snapshotNear(whole, `${Number(today.slice(0, 4)) - 1}-12-31`, 10)], [['من أول سجل', 'Since the first record'], whole[0] ?? null],
  ];
  const changes = comparable ? periods.flatMap(([n, s]) => (s ? [[n, changeSince(s, totals)] as const] : [])) : [], main = changes.find(([n]) => n[1] === 'Past month') ?? changes[changes.length - 1];

  // Each past day is shown in the base currency at that day's own rate.
  const point = (date: string, pounds: string, prices: Snapshot['prices']): Point[] => {
    const rate = view.base === 'EGP' ? new D(1) : prices[view.base] ? new D(prices[view.base]!) : null;
    if (!rate) return [];
    const v = new D(pounds).div(rate);
    return [{ date, value: view.hide ? 0 : v.toNumber(), label: view.hide ? '••••' : `${v.lt(0) ? '−' : ''}${v.abs().toNumber().toLocaleString('en-US', { maximumFractionDigits: 0 })} ${f.unit}` }];
  };
  const nowPrices = Object.fromEntries(Object.entries(market as Market).map(([k, m]) => [k, m.price]));
  const points = [...whole.flatMap(s => point(s.date, s.netWorth, s.prices)), ...(comparable && (view.base === 'EGP' || rateOf(view.base, market)) ? point(today, totals.netWorth.toFixed(2), nowPrices) : [])];
  const alerts = await openAlerts(), past = await openHistory(), cats = [...totals.byCategory].filter(([, v]) => v.gt(0)).sort((a, b) => b[1].cmp(a[1]));

  return <>
    {hello}
    <div className="hero"><div><h1 style={{ font: '400 16px/1.6 Figtree,Cairo,sans-serif' }}>{t(['صافي ثروتك', 'Net worth'])}</h1><div className="big"><Num>{f.whole(totals.netWorth)}</Num> <small>{f.unit}</small></div>
      {main ? <><p><Gain g={main[1].total} f={f} /> {t(main[0])}</p><p className="s"><Num>{f.signed(main[1].added)}</Num> {t(['فلوس أضفتها أو سحبتها', 'you added or took out'])}{t(['، ', ', '])}<Num>{f.signed(main[1].rest)}</Num> {t(['من السوق والأرباح', 'from the market and income'])}</p></>
        : <p className="s">{t(['التغيير هيظهر من تاني يوم، بعد أول لقطة يومية.', 'Changes appear from the second day, after the first daily record.'])}</p>}</div>
      <div className="tot"><div className="s">{t(['إجمالي أصولك', 'Total assets'])}<b><Num>{f.whole(totals.totalAssets)}</Num></b></div><div className="s">{t(['إجمالي التزاماتك', 'Total liabilities'])}<b><Num>{f.whole(totals.totalLiabilities.neg())}</Num></b></div></div></div>
    {totals.missing.length ? <div className="note warn mb"><span>{t(['مش محسوب في الإجمالي لأن مالوش سعر: ', 'Left out of the total because there is no price: '])}{totals.missing.map(m => m.name).join(t(['، ', ', ']))}</span></div> : null}
    <div className="under"><Link className="btn p" href="/transactions/new">{t(['سجّل معاملة', 'Record a transaction'])}</Link><Link className="btn" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link></div>
    <div className="cards">
      <section className="card"><h2>{t(['صافي ثروتك مع الوقت', 'Net worth over time'])}</h2>{points.length ? <Chart points={points} today={today} lang={view.lang} hide={view.hide} /> : <p className="s">{t(['مفيش يوم مكتمل الأسعار لسه.', 'No day has complete prices yet.'])}</p>}{points.length === 1 ? <p className="s">{t(['بنسجل لقطة كل يوم. الأيام اللي قبل ما تبدأ مش بنخمّنها.', 'One record is kept each day. Days before you started are never guessed.'])}</p> : null}</section>
      <section className="card"><div className="ghead mb"><h2>{t(['كسبان ولا خسران؟', 'Up or down?'])}</h2><Link className="back" href="/analytics">{t(['شوف التحليلات', 'See analytics'])}</Link></div><ProfitChart book={book} days={past.days} list={past.all} title={['مكسبك أو خسارتك في كل أصولك', 'Gain or loss on all your assets']} /><p className="s">{t(['كل أصولك مع بعض من يوم ما اشتريتها، بأسعار كل يوم. اللي سعره بإيدك محسوب على آخر سعر كتبته.', 'All your assets together since you bought them, at each day’s prices. The ones you price yourself use the last price you entered.'])}{past.left.length ? ` ${t(['مش محسوب لأن سعر شراه ناقص: ', 'Left out because what you paid is missing: '])}${past.left.map(a => a.name).join(t(['، ', ', ']))}.` : ''}</p></section>
      <section className="card"><h2>{t(['توزيع أصولك', 'What you own'])}</h2>{totals.totalAssets.gt(0) ? <Allocation totals={totals} /> : <p className="s">{t(['لسه مفيش أصول.', 'No assets yet.'])}</p>}{cats.map(([k, v]) => <div className="row" key={k}><Dot c={k} /><Link href={`/assets?type=${k}`}>{t(CATEGORY[k])}</Link><b><Num>{f.percent(v.div(totals.totalAssets).times(100), 0)}</Num></b><span className="v n" style={{ width: 'auto', minWidth: 80 }}>{f.whole(v)}</span></div>)}</section>
      {changes.length ? <section className="card wide"><h2>{t(['التغيير', 'Change'])}</h2><div className="changes">{changes.map(([n, c]) => <div key={n[1]}><span className="s">{t(n)}</span><b><Gain g={c.total} of={c.percent ? new D(c.total).div(c.percent).times(100) : null} f={f} /></b></div>)}</div></section> : null}
      <section className="card"><h2>{t(['المكسب والخسارة', 'Gains and losses'])}</h2><dl><dt>{t(['على اللي لسه معاك', 'On what you still hold'])}</dt><dd><Gain g={totals.unrealised} of={totals.knownCost} f={f} /></dd><dt>{t(['من اللي بعته', 'From sales'])}</dt><dd><Gain g={totals.realised} f={f} /></dd><dt>{t(['أرباح وفوايد استلمتها', 'Income received'])}</dt><dd><Num>{f.whole(totals.income)}</Num></dd></dl>{totals.holdings.some(h => h.position.cost === null && h.asset.currency + h.asset.category !== 'EGPcash') ? <p className="s" style={{ marginTop: 10 }}>{t(['الأصول اللي ماكتبتش تكلفتها مش داخلة في الحساب ده.', 'Assets without a cost are not part of this.'])}</p> : null}</section>
      <section className="card"><div className="ghead"><h2>{t(['التنبيهات', 'Alerts'])}</h2>{alerts.length > 3 ? <Link className="back" href="/alerts">{t([`كل التنبيهات (${alerts.length})`, `See all (${alerts.length})`])}</Link> : null}</div>{alerts.length ? <AlertList list={alerts.slice(0, 3)} t={t} /> : <p className="s">{t(['مفيش حاجة مطلوبة منك.', 'Nothing to do.'])}</p>}</section>
      <section className="card wide"><div className="ghead"><h2>{t(['آخر المعاملات', 'Recent transactions'])}</h2><Link className="back" href="/transactions">{t(['كل المعاملات', 'See all'])}</Link></div>{newest(live).slice(0, 4).map(x => <TxRow key={x.id} x={x} p={portfolio} f={f} totals={totals} />)}</section>
    </div>
    <Sources book={book} />
  </>;
}
