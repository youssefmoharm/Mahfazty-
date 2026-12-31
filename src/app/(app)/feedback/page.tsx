import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SettleReport } from '@/components/feedback';
import { Empty } from '@/components/ui';
import { KINDS, type Report } from '@/lib/feedback';
import { momentText, tr } from '@/lib/i18n';
import { loadReports, requireOwner } from '@/server/feedback';
import { titled } from '@/server/title';

export const generateMetadata = titled(['بلاغات المستخدمين', 'Reports from users']);
/** For the people who run Mahfazty. Everyone else is told the page does not exist. */
export default async function Reports() {
  const me = await requireOwner();
  if (!me) notFound();
  const { lang } = me.profile, t = tr(lang), list = await loadReports(), open = list.filter(r => !r.done), done = list.filter(r => r.done);
  const card = (r: Report) => <article className="report" key={r.id}><p className="s"><b>{t(KINDS[r.kind])}</b> · <bdi>{momentText(r.at, lang)}</bdi> · <bdi className="n">{r.page}</bdi>{r.device ? <> · <bdi>{r.device}</bdi></> : null}</p><p className="said" dir="auto">{r.message}</p><div className="act">{r.email ? <a className="btn t" href={`mailto:${r.email}`}>{t(['رد على ', 'Answer '])}<bdi>{r.email}</bdi></a> : null}<SettleReport id={r.id} done={r.done} lang={lang} /></div></article>;
  return <><Link className="back" href="/settings">{t(['الإعدادات', 'Settings'])}</Link><h1 className="mb">{t(['بلاغات المستخدمين', 'Reports from users'])}</h1>
    {list.length ? <div className="stack">{open.length ? <section className="card"><h2>{t([`مفتوح (${open.length})`, `Open (${open.length})`])}</h2>{open.map(card)}</section> : null}{done.length ? <section className="card"><h2>{t([`خلص (${done.length})`, `Done (${done.length})`])}</h2>{done.map(card)}</section> : null}</div> : <Empty art="tea" title={t(['مفيش بلاغات', 'No reports'])} text={t(['أي بلاغ يتبعت من زرار البلاغات هيظهر هنا.', 'Anything sent with the report button appears here.'])} />}</>;
}
