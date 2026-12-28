import type { Metadata } from 'next';
import Link from 'next/link';
import { Chart, type Point } from '@/components/chart';
import { CarForm, RenewCar } from '@/components/owned';
import { Gain, Num } from '@/components/ui';
import { counted, dateText, type Pair } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { AHEAD, carDates, type CarDate } from '@/lib/schedule';
import { openSchedule } from '@/server/schedule';

export const metadata: Metadata = { title: 'العربية' };
const NAMES: Record<CarDate, Pair> = { licence: ['الرخصة', 'Licence'], insurance: ['التأمين', 'Insurance'], service: ['الصيانة', 'Service'] };
export default async function Cars() {
  const { schedule, portfolio, totals, today, view, f } = await openSchedule(), { t } = f, known = new Set(schedule.cars!.map(c => c.assetId)), others = totals.holdings.filter(h => h.asset.category === 'other' && h.position.quantity.gt(0) && !known.has(h.asset.id)).map(h => ({ id: h.asset.id, name: h.asset.name }));
  const cars = schedule.cars!.flatMap(car => { const h = totals.holdings.find(x => x.asset.id === car.assetId); return h ? [{ car, h }] : []; });
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['العربية', 'Car'])}</h1><p className="s mb">{t(['قيمتها مع الوقت، ومواعيد الرخصة والتأمين والصيانة. بنفكّرك قبلها بأسبوعين.', 'Its value over time, and the dates of its licence, insurance and service. We remind you two weeks before.'])}</p>
    {cars.map(({ car, h }) => { const a = h.asset, live = portfolio.transactions.filter(x => !x.deletedAt && x.assetId === a.id), share = h.position.quantity, year = live.filter(x => x.type === 'fee' && x.date.startsWith(today.slice(0, 4))).reduce((s, x) => s.plus(new D(x.amount!).times(x.rate)), new D(0)), point = (date: string, v: D): Point => ({ date, value: view.hide ? 0 : v.div(view.rate).toNumber(), label: `${f.whole(v)} ${f.unit}` });
      const open = live.find(x => x.type === 'open'), typed = live.filter(x => x.price).sort((x, y) => x.date.localeCompare(y.date) || x.seq - y.seq).map(x => point(x.date, new D(x.price!).times(share))), bought = open?.cost && a.acquiredOn && a.acquiredOn < open.date ? [point(a.acquiredOn, new D(open.cost))] : [], points = [...new Map([...bought, ...typed, ...(h.value ? [point(today, h.value)] : [])].map(p => [p.date, p])).values()];
      return <section className="card mb" id={a.id} key={a.id}><div className="ghead mb"><h2>{a.name}</h2><Link className="back" href={`/assets/${a.id}`}>{t(['صفحة الأصل', 'Asset page'])}</Link></div><div className="cols"><div>
          <p className="total"><Num>{h.value ? f.whole(h.value) : '—'}</Num> <span className="s">{f.unit}</span></p>{h.gain ? <p><Gain g={h.gain} of={h.position.cost} f={f} /> <span className="s">{t(['من يوم ما اشتريتها', 'since you bought it'])}</span></p> : null}
          {points.length > 1 ? <Chart points={points} today={today} lang={view.lang} hide={view.hide} title={[`قيمة ${a.name}`, `Value of ${a.name}`]} gapNote={['المتقطع: مفيش تقييم مكتوب بين اليومين.', 'Dashed: no valuation was entered in between.']} /> : <p className="s gap">{t(['حدّث قيمتها كل كام شهر، والرسم هيظهر هنا.', 'Update its value every few months and a chart appears here.'])}</p>}
          <div className="act gap"><Link className="btn" href={`/transactions/new?type=value&asset=${a.id}`}>{t(['حدّث قيمتها', 'Update its value'])}</Link><Link className="btn" href={`/transactions/new?type=fee&asset=${a.id}`}>{t(['سجّل مصاريف', 'Record a cost'])}</Link></div>{year.gt(0) ? <p className="s gap">{t(['صرفت عليها السنة دي ', 'Spent on it this year: '])}<Num>{f.whole(year)}</Num> {f.unit}</p> : null}</div>
        <div><h3>{t(['المواعيد', 'Dates'])}</h3>{carDates(car).length ? carDates(car).map(({ what, date }) => { const days = Math.round((Date.parse(date) - Date.parse(today)) / 864e5), late = days <= 0, near = days <= AHEAD; return <div className="alert" key={what} style={{ '--c': `var(--${late ? 'danger' : near ? 'warning' : 'success'})` } as React.CSSProperties}><div><b>{t(NAMES[what])}</b><p className="s">{dateText(date, view.lang)} · {late ? t(['ميعادها جه', 'due now']) : t([`فاضل ${counted(days, 'يوم', 'يومين', 'أيام', 'day')[0]}`, `${counted(days, 'يوم', 'يومين', 'أيام', 'day')[1]} left`])}</p></div>{near || what === 'service' ? <RenewCar id={a.id} what={what} lang={view.lang} /> : null}</div>; }) : <p className="s">{t(['لسه مفيش مواعيد. ضيفها من تحت.', 'No dates yet. Add them below.'])}</p>}
          <details className="more gap"><summary>{t(['عدّل المواعيد', 'Change the dates'])}</summary><div className="gap"><CarForm key={JSON.stringify(car)} lang={view.lang} today={today} others={[]} car={car} /></div></details></div></div></section>; })}
    <section className="card"><h2>{t(cars.length ? ['ضيف عربية تانية', 'Add another car'] : ['ضيف عربيتك', 'Add your car'])}</h2><CarForm lang={view.lang} today={today} others={others} /></section></>;
}
