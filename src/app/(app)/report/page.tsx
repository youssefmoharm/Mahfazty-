import Link from 'next/link';
import { Empty, Gain, Num } from '@/components/ui';
import { dateText, monthText } from '@/lib/i18n';
import { monthReport, monthsOf } from '@/lib/report';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['التقرير الشهري', 'Monthly report']);

export default async function Report() {
  const { portfolio, snapshots, market, view, today, f } = await openBook(), { t } = f;
  const list = portfolio.transactions.some(x => !x.deletedAt) ? monthsOf(snapshots, today).slice(0, 24).flatMap(m => { const r = monthReport(portfolio, snapshots, market, m, today); return r ? [r] : []; }) : [];
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1 className="mb">{t(['التقرير الشهري', 'Monthly report'])}</h1>
    {list.length ? <><p className="s mb">{t(['ملف PDF فيه صافي ثروتك، وإيه اللي اتغير في الشهر، وأصولك ومعاملاتك. المبالغ بتظهر في الملف حتى لو مخفية هنا.', 'A PDF with your net worth, what changed during the month, your assets and transactions. Amounts show in the file even when hidden here.'])}</p>
      <div className="cards">{list.map(r => <section className="card" key={r.month}><h2>{monthText(r.month, view.lang)}</h2><p className="s">{r.ongoing ? t(['الشهر لسه ماخلصش، فالتقرير لحد النهارده.', 'The month is not over, so this runs up to today.']) : t([`لحد ${dateText(r.end.date, view.lang)}`, `Up to ${dateText(r.end.date, view.lang)}`])}</p>
        <dl><dt>{t(['صافي ثروتك', 'Net worth'])}</dt><dd><Num>{f.whole(r.end.totals.netWorth)}</Num></dd>{r.change && r.start ? <><dt>{t([`التغيير من ${dateText(r.start.date, view.lang)}`, `Change since ${dateText(r.start.date, view.lang)}`])}</dt><dd><Gain g={r.change} f={f} /></dd></> : null}</dl>
        <div className="act gap"><a className="btn p" href={`/api/report?month=${r.month}&lang=ar`} download>{t(['نزّله بالعربي', 'Download in Arabic'])}</a><a className="btn" href={`/api/report?month=${r.month}&lang=en`} download>{t(['نزّله بالإنجليزي', 'Download in English'])}</a></div></section>)}</div></>
      : <Empty art="felucca" title={t(['لسه مفيش تقرير', 'No report yet'])} text={t(['سجّل أول أصل، وتقرير الشهر هيجهز.', 'Record your first asset and this month’s report will be ready.'])}><Link className="btn p" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link></Empty>}</>;
}
