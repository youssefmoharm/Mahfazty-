import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClearAsset, Rename } from '@/components/buttons';
import { OwedDate, OwedMove } from '@/components/owned';
import { accountsIn } from '@/components/savings';
import { Num, TxRow, newest } from '@/components/ui';
import { CURRENCY, dateText } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { openSchedule } from '@/server/schedule';
import { titled } from '@/server/title';

export const generateMetadata = titled(['فلوس ليك عند حد', 'Money owed to you']);
export default async function OwedOne({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, book = await openSchedule(), { schedule, portfolio, totals, today, view, f } = book, { t } = f, a = portfolio.assets.find(x => x.id === id && x.category === 'lent'); if (!a) notFound();
  const left = totals.ledger.positions.get(a.id)!.quantity, on = schedule.owed!.find(o => o.assetId === a.id)?.dueOn ?? null, every = portfolio.transactions.filter(x => x.assetId === a.id), live = every.filter(x => !x.deletedAt), lent = live.filter(x => x.type !== 'sell').reduce((s, x) => s.plus(x.quantity ?? 0), new D(0)), back = lent.minus(left), n = lent.gt(0) ? back.div(lent).times(100).toNumber() : 0, coin = t(CURRENCY[a.currency]), accounts = accountsIn(book, a.currency);
  const move = { id: a.id, left: left.toFixed(), currency: a.currency, accounts, lang: view.lang, today };
  return <><Link className="back" href="/owed">{t(['فلوس ليك عند حد', 'Money owed to you'])}</Link>
    <div className="hero"><div><h1>{a.name}</h1><div className="big"><Num>{f.own(left)}</Num> <small>{coin}</small></div><p className={left.gt(0) && on && on <= today ? 'late' : 's'}>{left.gt(0) ? on ? on <= today ? t([`كان ميعادها ${dateText(on, 'ar')}.`, `It was due on ${dateText(on, 'en')}.`]) : t([`ترجع ${dateText(on, 'ar')}.`, `Due back on ${dateText(on, 'en')}.`]) : t(['من غير ميعاد رجوع.', 'No date to come back.']) : t(['رجعت كلها.', 'All of it came back.'])}</p><Rename id={a.id} name={a.name} lang={view.lang} /></div>
      <div className="act">{left.gt(0) ? <OwedMove key={left.toFixed()} kind="back" main {...move} /> : null}<OwedMove kind="more" {...move} /><ClearAsset small lang={view.lang} id={a.id} name={a.name} transactions={every.filter(x => !x.accountId).length} linked={every.filter(x => x.accountId).length} /></div></div>
    <div className="cols"><div className="stack"><section className="card"><h2>{t(['رجع منها كام', 'How much came back'])}</h2><div className="meter" role="img" aria-label={`${n.toFixed(0)}%`}><i style={{ width: `${n}%` }} /></div><dl><dt>{t(['سلّفت كله', 'Lent in all'])}</dt><dd><Num>{f.own(lent)}</Num></dd><dt>{t(['رجع', 'Came back'])}</dt><dd><Num>{f.own(back)}</Num></dd><dt>{t(['فاضل', 'Left'])}</dt><dd><Num>{f.own(left)}</Num></dd></dl></section>
      <section className="card"><h2>{t(['المعاملات', 'Transactions'])}</h2>{newest(live).map(x => <TxRow key={x.id} x={x} p={portfolio} f={f} totals={totals} />)}</section></div>
      <div className="stack">{left.gt(0) ? <section className="card"><h2>{t(['ميعاد الرجوع', 'When it is due'])}</h2><OwedDate key={on} id={a.id} dueOn={on} lang={view.lang} today={today} /></section> : null}
        <section className="card"><h2>{t(['الزكاة', 'Zakat'])}</h2><p className="s">{t(['الفلوس اللي عند حد مش محسوبة في حاسبة الزكاة وهي بعيد عنك. دار الإفتاء بتقول إن زكاتها بتطلع لما ترجعلك، عن سنة واحدة بس.', 'Money someone else holds is left out of the zakat calculator while it is away. Dar al-Ifta says its zakat is paid once it comes back, for one year only.'])}</p><a className="back" href="https://www.dar-alifta.org/ar/fatwa/details/14460" target="_blank" rel="noreferrer">{t(['الفتوى رقم 4399', 'Fatwa 4399'])}</a></section></div></div></>;
}
