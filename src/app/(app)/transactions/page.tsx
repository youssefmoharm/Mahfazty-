import type { Metadata } from 'next';
import Link from 'next/link';
import { Filters } from '@/components/filters';
import { Empty, Num, TxRow, newest } from '@/components/ui';
import { TYPE, monthText } from '@/lib/i18n';
import { TX_TYPES } from '@/lib/types';
import { openBook } from '@/server/book';

export const metadata: Metadata = { title: 'المعاملات' };
const PAGE = 100;

export default async function Transactions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { portfolio: p, totals, f, view } = await openBook(), { t } = f, s = await searchParams, one = (k: string) => (typeof s[k] === 'string' ? s[k] : '');
  const type = TX_TYPES.find(k => k === one('type')), word = one('q').trim().toLowerCase(), from = one('from'), to = one('to') || '9999', deleted = one('deleted') === '1', show = Math.max(PAGE, Number(one('show')) || 0);
  const names = new Map([...p.assets, ...p.liabilities].map(x => [x.id, x.name]));
  const found = newest(p.transactions.filter(x => !!x.deletedAt === deleted && (!type || x.type === type) && x.date >= from && x.date <= to
    && [...[x.assetId, x.accountId, x.toAssetId, x.liabilityId].map(i => names.get(i ?? '')), ...TYPE[x.type], x.memo].filter(Boolean).join(' ').toLowerCase().includes(word)));
  const page = found.slice(0, show), months = [...new Set(page.map(x => x.date.slice(0, 7)))], whole = !type && !word && !from && to === '9999' && !deleted;
  return <>
    <div className="hero"><div><h1>{t(['المعاملات', 'Transactions'])}</h1><p className="s">{t(['كل حركة غيّرت اللي تملكه أو اللي عليك.', 'Everything that changed what you own or owe.'])}</p></div><div className="act"><Link className="btn p" href="/transactions/new">{t(['سجّل معاملة', 'Record a transaction'])}</Link></div></div>
    {p.transactions.length ? <Filters action="/transactions" go={t(['دوّر', 'Search'])} key={`${one('from')}${one('to')}${type}${word}${deleted}`}><input type="search" name="q" defaultValue={one('q')} placeholder={t(['دوّر باسم الأصل أو النوع', 'Search by asset or type'])} aria-label={t(['دوّر في المعاملات', 'Search transactions'])} />
      <select name="type" defaultValue={type ?? ''} aria-label={t(['نوع المعاملة', 'Transaction type'])}><option value="">{t(['كل الأنواع', 'All types'])}</option>{TX_TYPES.map(k => <option key={k} value={k}>{t(TYPE[k])}</option>)}</select>{deleted ? <input type="hidden" name="deleted" value="1" /> : null}
      <details className="period" open={!!from || to !== '9999'}><summary>{t(['حدد فترة', 'Choose dates'])}</summary><label>{t(['من', 'From'])}<input type="date" name="from" defaultValue={from} aria-label={t(['من تاريخ', 'From date'])} /></label><label>{t(['لحد', 'To'])}<input type="date" name="to" defaultValue={one('to')} aria-label={t(['لتاريخ', 'To date'])} /></label></details></Filters> : null}
    {!p.transactions.length ? <Empty art="felucca" title={t(['لسه مفيش معاملات', 'No transactions yet'])} text={t(['أول أصل تضيفه هيتسجل هنا.', 'The first asset you add is recorded here.'])}><Link className="btn p" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link></Empty>
      : !found.length ? <Empty art="felucca" title={t(deleted ? ['مفيش معاملات محذوفة', 'No deleted transactions'] : ['مفيش معاملات مطابقة', 'No transactions match'])} text={t(['جرّب كلمة تانية أو فترة أوسع.', 'Try another word or a wider period.'])}><Link className="btn" href="/transactions">{t(['امسح الفلاتر', 'Clear filters'])}</Link></Empty> : <>
        <p className="s" role="status"><Num>{found.length}</Num> {t(['معاملة', found.length === 1 ? 'transaction' : 'transactions'])}{whole || deleted ? null : <> · <Link className="link" href="/transactions">{t(['امسح الفلاتر', 'Clear filters'])}</Link></>}</p>{deleted ? null : <p className="s touchonly">{t(['اسحب أي معاملة على الجنب عشان تعدّلها أو تحذفها.', 'Slide any transaction aside to edit or delete it.'])}</p>}
        {months.map(m => { const added = totals.ledger.contributedByMonth.get(m); return <section className="card" style={{ marginTop: 14 }} key={m}><div className="ghead"><h2>{monthText(m, view.lang)}</h2>{whole && added && !added.isZero() ? <span className="s">{t(added.lt(0) ? ['خرج من محفظتك', 'Left your portfolio'] : ['أضفت لمحفظتك', 'You added'])} <Num>{f.whole(added.abs())}</Num></span> : null}</div>{page.filter(x => x.date.startsWith(m)).map(x => <TxRow key={x.id} x={x} p={p} f={f} totals={totals} />)}</section>; })}
        {found.length > show ? <p className="gap"><Link className="btn" href={`/transactions?${new URLSearchParams({ ...Object.fromEntries(['q', 'type', 'from', 'to', 'deleted'].map(k => [k, one(k)]).filter(e => e[1])), show: String(show + PAGE) })}`}>{t(['اعرض أكتر', 'Show more'])}</Link></p> : null}</>}
    {p.transactions.length ? <p className="gap"><Link className="link s" href={deleted ? '/transactions' : '/transactions?deleted=1'}>{deleted ? t(['ارجع للمعاملات', 'Back to transactions']) : t(['شوف المحذوفة', 'Show deleted'])}</Link></p> : null}
  </>;
}
