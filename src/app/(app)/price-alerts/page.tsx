import type { Metadata } from 'next';
import Link from 'next/link';
import { DeletePriceAlert, PriceAlertForm } from '@/components/price-alert-form';
import { Sources } from '@/components/sources';
import { momentText } from '@/lib/i18n';
import { FOLLOW, alertName, pounds, priceNow } from '@/lib/price-alerts';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { canMail, loadPriceAlerts } from '@/server/price-alerts';

export const metadata: Metadata = { title: 'تنبيهات الأسعار' };

export default async function PriceAlerts() {
  const book = await openBook(), { person, market, view, today, f } = book, { t } = f, list = await asPerson(person.id, q => loadPriceAlerts(q, person.id));
  const now = Object.fromEntries(FOLLOW.flatMap(x => { const p = priceNow(x, market); return p ? [[x.k, p.toFixed(4)]] : []; }));
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1 className="mb">{t(['تنبيهات الأسعار', 'Price alerts'])}</h1><div className="cards">
    <section className="card"><h2>{t(['تنبيه جديد', 'New alert'])}</h2>{Object.keys(now).length ? <PriceAlertForm lang={view.lang} today={today} now={now} mail={canMail() ? person.email : null} /> : <p className="s">{t(['مفيش أسعار محفوظة دلوقتي.', 'No prices are stored right now.'])}</p>}
      <p className="s gap">{t(['الدهب بيتراجع كل ساعة، والعملات والفضة مرة في اليوم، فالتنبيه ممكن يتأخر عن السوق.', 'Gold is checked every hour, currencies and silver once a day, so an alert can come later than the market.'])} {canMail() ? '' : t(['التنبيه بيظهر جوه محفظتى لما السعر يوصل.', 'The alert shows inside the app when the price gets there.'])}</p></section>
    <section className="card"><h2>{t(['تنبيهاتك', 'Your alerts'])}</h2>{list.length ? list.map(a => <div className="alert" key={a.id} style={{ '--c': `var(--${a.reachedAt ? 'success' : 'information'})` } as React.CSSProperties}><div><b>{t(alertName(a))}</b><p className="s">{a.reachedAt ? t([`وصل ${pounds(a.reachedPrice!)} جنيه، ${momentText(a.reachedAt, view.lang)}`, `Reached ${pounds(a.reachedPrice!)} pounds, ${momentText(a.reachedAt, view.lang)}`]) : t([`مستنيين ${a.rises ? 'يطلع' : 'ينزل'} لـ ${pounds(a.price)} جنيه`, `Waiting for it to ${a.rises ? 'rise' : 'fall'} to ${pounds(a.price)} pounds`])}{a.email ? t([' (وبالإيميل)', ' (and by email)']) : ''}</p></div><DeletePriceAlert id={a.id} lang={view.lang} name={t(alertName(a))} /></div>) : <p className="s">{t(['لسه مفيش تنبيهات.', 'No alerts yet.'])}</p>}</section>
  </div><Sources book={book} /></>;
}
