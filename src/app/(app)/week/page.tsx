import type { Metadata } from 'next';
import Link from 'next/link';
import { Gain, Num } from '@/components/ui';
import { CATEGORY, dateText } from '@/lib/i18n';
import { weekText } from '@/lib/week';
import { openBook } from '@/server/book';
import { weeksOf } from '@/server/week';

export const metadata: Metadata = { title: 'ملخص الأسبوع' };
export default async function WeekPage() {
  const book = await openBook(), { portfolio, totals, view, f } = book, { t } = f, list = weeksOf(book), [now, ...past] = list;
  return <><Link className="back" href="/overview">{t(['نظرة عامة', 'Overview'])}</Link><div className="hero"><div><h1>{t(['ملخص الأسبوع', 'Weekly summary'])}</h1><p className="s">{t(['إيه اللي اتغير في ثروتك، وليه. الأرقام من سجلك اليومي وأسعار كل يوم.', 'What changed in your wealth, and why. The figures come from your daily record and each day’s prices.'])}</p></div></div>
    {!now ? <section className="card"><p>{totals.missing.length ? t([`فيه أصل من غير سعر (${totals.missing.map(m => m.name).join('، ')})، فمش هنقدر نقارن الأسبوع.`, `Something has no price (${totals.missing.map(m => m.name).join(', ')}), so this week cannot be compared.`]) : t(['أول ملخص هيظهر من تاني يوم، بعد أول سجل يومي.', 'The first summary appears from the second day, after the first daily record.'])}</p></section>
      : <div className="cols"><div className="stack"><section className="card"><h2>{dateText(now.from.date, view.lang)} – {dateText(now.to.date, view.lang)}</h2><div className="telling">{weekText(now, portfolio, f).map(s => <p key={s}>{s}</p>)}</div>{now.young ? <p className="s gap">{t(['سجلك لسه أقل من أسبوع، فالمقارنة من أول يوم فيه.', 'Your record is younger than a week, so this compares with its first day.'])}</p> : null}</section>
          {past.length ? <section className="card"><h2>{t(['الأسابيع اللي فاتت', 'Earlier weeks'])}</h2>{past.map(w => <details className="more" key={w.to.date}><summary><span>{dateText(w.from.date, view.lang)} – {dateText(w.to.date, view.lang)}</span><span className="end"><Gain g={w.total} f={f} /></span></summary><div className="telling">{weekText(w, portfolio, f).map(s => <p key={s}>{s}</p>)}</div></details>)}</section> : null}</div>
        <div className="stack"><section className="card"><h2>{t(['التغيير بالأرقام', 'The change in figures'])}</h2><dl><dt>{t(['فلوس أضفتها أو سحبتها', 'You added or took out'])}</dt><dd><Num>{f.signed(now.added)}</Num></dd><dt>{t(['من السوق والأرباح والمصاريف', 'Market, income and costs'])}</dt><dd><Num>{f.signed(now.rest)}</Num></dd><dt>{t(['التغيير كله', 'Total change'])}</dt><dd><Gain g={now.total} f={f} /></dd></dl>
          {now.movers.length ? <><h3 className="gap">{t(['مكسب كل نوع', 'Gain of each kind'])}</h3><dl>{now.movers.map(m => <div key={m.category} style={{ display: 'contents' }}><dt>{t(CATEGORY[m.category])}</dt><dd><Gain g={m.gain} f={f} /></dd></div>)}</dl></> : null}</section></div></div>}
  </>;
}
