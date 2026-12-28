import type { Metadata } from 'next';
import Link from 'next/link';
import { ReminderButtons, ReminderForm } from '@/components/schedule';
import { Num } from '@/components/ui';
import { CURRENCY, dateText, monthText } from '@/lib/i18n';
import { D, rateOf } from '@/lib/ledger';
import { addMonths } from '@/lib/savings';
import type { Event } from '@/lib/schedule';
import { openSchedule } from '@/server/schedule';

export const metadata: Metadata = { title: 'تقويم الفلوس' };
const SPANS = [1, 3, 12];
export default async function Calendar({ searchParams }: { searchParams: Promise<{ months?: string }> }) {
  const { until, today, market, view, f } = await openSchedule(), { t } = f, asked = Number((await searchParams).months), span = SPANS.includes(asked) ? asked : 3, list = until(addMonths(today, span)), late = list.filter(e => e.late), ahead = list.filter(e => !e.late), months = [...new Set(ahead.map(e => e.date.slice(0, 7)))];
  const pounds = (es: Event[], way: 1 | -1) => es.filter(e => e.way === way && e.amount).reduce((s, e) => s.plus(e.amount!.times(rateOf(e.currency, market) ?? 0)), new D(0));
  const row = (e: Event) => <div className="alert" key={e.key} style={{ '--c': `var(--${e.late ? 'warning' : e.way === 1 ? 'success' : e.way === -1 ? 'danger' : 'information'})` } as React.CSSProperties}><div><b><Link href={e.href}>{t(e.title)}</Link></b><p className="s">{dateText(e.date, view.lang)}{e.amount ? <> · <Num>{e.way === 1 ? '+' : e.way === -1 ? '−' : ''}{f.own(e.amount)}</Num> {t(CURRENCY[e.currency])}</> : null}</p></div>
    <div className="act">{e.record ? <Link className="btn t" href={e.record}>{t(['سجّله', 'Record it'])}</Link> : null}{e.kind === 'own' && e.own ? <ReminderButtons id={e.own} day={e.date} due={e.late} lang={view.lang} /> : null}</div></div>;
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><div className="hero"><div><h1>{t(['تقويم الفلوس', 'Money calendar'])}</h1><p className="s">{t(['كل اللي داخل واللي خارج ومواعيدك في مكان واحد: شهادات، جمعيات، أقساط، إيجار، سلف وخطط.', 'What comes in, what goes out and your dates in one place: certificates, circles, installments, rent, loans and plans.'])}</p></div>
      <nav className="pills" aria-label={t(['المدة', 'Period'])}>{SPANS.map(n => <Link key={n} className="pill" aria-current={n === span} href={`/calendar?months=${n}`}>{n === 1 ? t(['شهر', '1 month']) : n === 3 ? t(['3 شهور', '3 months']) : t(['سنة', '1 year'])}</Link>)}</nav></div>
    <div className="cols"><div className="stack">
      {late.length ? <section className="card"><h2>{t(['ميعاده جه ولسه ما اتسجلش', 'Due and not recorded yet'])}</h2>{late.map(row)}</section> : null}
      {months.map(m => { const es = ahead.filter(e => e.date.startsWith(m)), come = pounds(es, 1), go = pounds(es, -1); return <section className="card" key={m}><div className="ghead"><h2>{monthText(m, view.lang)}</h2><span className="s">{come.gt(0) ? <>{t(['داخل ', 'In '])}<Num>{f.whole(come)}</Num> </> : null}{go.gt(0) ? <>{t(['خارج ', 'Out '])}<Num>{f.whole(go)}</Num></> : null}</span></div>{es.map(row)}</section>; })}
      {list.length ? null : <section className="card"><p>{t(['مفيش مواعيد في المدة دي.', 'Nothing is due in this period.'])}</p><p className="s">{t(['ضيف ', 'Add '])}<Link className="back" href="/debts">{t(['أقساطك', 'your installments'])}</Link>{t(['، أو ', ', '])}<Link className="back" href="/property">{t(['إيجار عقارك', 'your rent'])}</Link>{t(['، أو ', ', or '])}<Link className="back" href="/assets/new/savings">{t(['شهادة أو جمعية', 'a certificate or circle'])}</Link>{t(['، وهتظهر هنا لوحدها.', ', and it shows here by itself.'])}</p></section>}
      </div><div className="stack"><section className="card"><h2>{t(['ضيف ميعاد', 'Add a date'])}</h2><ReminderForm lang={view.lang} today={today} /></section>
      <section className="card"><h2>{t(['على موبايلك', 'On your phone'])}</h2><p className="s mb">{t(['نزّل مواعيد السنة الجاية وافتحها بتقويم موبايلك، وهيفكّرك قبلها بيوم. الملف نسخة من النهارده، فنزّله تاني لو مواعيدك اتغيرت.', 'Download the coming year and open it in your phone’s calendar, with a reminder the day before. The file is a copy from today, so download it again when your dates change.'])}</p><div className="act"><a className="btn" href="/api/calendar" download>{t(['نزّلها من غير مبالغ', 'Download without amounts'])}</a><a className="btn t" href="/api/calendar?amounts=1" download>{t(['نزّلها بالمبالغ', 'Download with amounts'])}</a></div></section></div></div></>;
}
