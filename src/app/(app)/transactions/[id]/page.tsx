import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DeleteTx } from '@/components/buttons';
import { Gain, Num, txAmount, txTitle, txWhere } from '@/components/ui';
import { CURRENCY, cairoDay, dateText, type Pair } from '@/lib/i18n';
import { purchase } from '@/lib/ledger';
import type { Tx } from '@/lib/types';
import { asPerson } from '@/server/db';
import { loadRevisions } from '@/server/store/portfolio';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['المعاملة', 'Transaction']);
export default async function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { person, portfolio: p, totals, f, view } = await openBook(), { t } = f, x = p.transactions.find(y => y.id === id);
  if (!x) notFound();
  const rows = await asPerson(person.id, q => loadRevisions(q, id));
  const a = p.assets.find(y => y.id === x.assetId), g = totals.ledger.saleGains.get(x.id), row = (k: Pair, v: React.ReactNode) => (v ? <><dt>{t(k)}</dt><dd>{v}</dd></> : null), cur = t(CURRENCY[x.currency]);
  const split = a?.unit === 'gram' ? purchase(x) : null;
  // A revision holds what the record said before the change, so the change itself is the difference from the next one.
  const text = (v: unknown) => (v === null || v === undefined ? null : String(v)), states = [...rows.map(r => r.before), null];
  const log: [string, string][] = [[cairoDay(new Date(x.createdAt)), t(['اتسجلت', 'Recorded'])], ...rows.map((r, i): [string, string] => {
    const was = r.before, then = states[i + 1], goneAfter = then ? then.deleted_at !== null : x.deletedAt !== null, day = cairoDay(r.changed_at);
    if ((was.deleted_at !== null) !== goneAfter) return [day, goneAfter ? t(['اتحذفت', 'Deleted']) : t(['رجعت', 'Restored'])];
    const old: Tx = { ...x, date: String(was.occurred_on), amount: text(was.amount), quantity: text(was.quantity), price: text(was.price), currency: was.currency as Tx['currency'] };
    return [day, `${t(['اتعدلت. كانت: ', 'Edited. It was: '])}${txAmount(old, p, f)}${t(['، ', ', '])}${dateText(old.date, view.lang)}${x.type === 'open' && was.cost ? t([`، بتكلفة ${f.own(String(was.cost))}`, `, cost ${f.own(String(was.cost))}`]) : ''}`];
  })];
  return <>
    <Link className="back" href="/transactions">{t(['كل المعاملات', 'All transactions'])}</Link>
    <div className="hero"><div><h1>{txTitle(x, p, f)}</h1><div className="big"><span className="m">{txAmount(x, p, f)}</span></div></div><div className="act">{x.deletedAt ? null : <Link className="btn" href={`/transactions/${x.id}/edit`}>{t(['عدّل', 'Edit'])}</Link>}<DeleteTx id={x.id} deleted={!!x.deletedAt} lang={view.lang} /></div></div>
    {x.type === 'transfer' ? <div className="note mb"><span>{t(['التحويل بين حساباتك مش بيتحسب فلوس جديدة ولا مكسب.', 'Moving money between your own accounts never counts as new money or a gain.'])}</span></div> : null}
    <div className="cards"><section className="card"><h2>{t(['التفاصيل', 'Details'])}</h2><dl>{row(['التاريخ', 'Date'], dateText(x.date, view.lang))}{a ? row(['الأصل', 'Asset'], <Link href={`/assets/${a.id}`} style={{ textDecoration: 'underline' }}>{a.name}</Link>) : row(['الالتزام', 'Liability'], p.liabilities.find(l => l.id === x.liabilityId)?.name)}
      {a && x.quantity ? row(['الكمية', 'Quantity'], <><Num>{f.quantity(a, x.quantity)}</Num> {f.unitName(a)}</>) : null}{x.cost ? row(x.gift ? ['قيمته يوم ما جالك، بالجنيه', 'Worth when received, in pounds'] : ['التكلفة بالجنيه', 'Cost, in pounds'], <Num>{f.own(x.cost)}</Num>) : null}{split?.making ? row(['منها مصنعية', 'Of which making charge'], <><Num>{f.own(split.making)}</Num>{split.worked && x.daySource ? t([' (تقدير)', ' (estimate)']) : ''}</>) : null}{x.fee ? row(['المصاريف', 'Fees'], <><Num>{f.own(x.fee)}</Num> {cur}</>) : null}
      {x.currency !== 'EGP' ? row(['سعر الصرف بالجنيه', 'Rate in pounds'], <Num>{f.price(x.rate)}</Num>) : null}{row(['الحركة', 'Movement'], txWhere(x, p, f))}{g ? row(['مكسب أو خسارة البيع', 'Gain or loss on the sale'], <Gain g={g} f={f} />) : null}{row(['ملاحظة', 'Note'], x.memo)}</dl></section>
      <section className="card"><h2>{t(['سجل التغييرات', 'Change history'])}</h2>{log.map(([d, s], i) => <div className="item" key={i}><span>{s}</span><span className="s">{dateText(d, view.lang)}</span></div>)}</section></div>
  </>;
}
