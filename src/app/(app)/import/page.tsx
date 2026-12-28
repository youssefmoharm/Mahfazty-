import type { Metadata } from 'next';
import Link from 'next/link';
import { UndoImport } from '@/components/buttons';
import { ImportFile } from '@/components/import';
import { cairoDay, dateText } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';

export const metadata: Metadata = { title: 'استيراد من ملف' };
export default async function Import() {
  const { person, portfolio, market, view, today, totals, f: { t } } = await openBook(), here = new Set(portfolio.assets.map(a => a.id));
  const past = (await asPerson(person.id, q => q('select id, assets, created_at from app.imports order by created_at desc limit 20'))).rows.map(r => ({ id: r.id as string, date: cairoDay(r.created_at), assets: (r.assets as string[]).filter(a => here.has(a)) })).filter(r => r.assets.length);
  const later = (ids: string[]) => portfolio.transactions.filter(x => x.type !== 'open' && [x.assetId, x.toAssetId, x.accountId].some(a => a && ids.includes(a))).length;
  const counts = Object.fromEntries(portfolio.assets.map(a => [a.id, totals.ledger.positions.get(a.id)!.count ? totals.ledger.positions.get(a.id)!.quantity.toFixed() : '0']));
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['استيراد من ملف', 'Import from a file'])}</h1><p className="s mb">{t(['هات أصولك من ملف Excel أو CSV. هتشوفها وتراجعها الأول، ومفيش حاجة بتتحفظ غير لما توافق.', 'Bring your assets in from an Excel or CSV file. You see and check them first, and nothing is saved until you agree.'])}</p>
    <ImportFile {...{ assets: portfolio.assets, counts, market, view, today }} />
    {past.length ? <section className="card" style={{ marginTop: 20 }}><h2>{t(['اللي استوردته قبل كده', 'Earlier imports'])}</h2>{past.map(p => <div className="alert" key={p.id} style={{ '--c': 'var(--success)' } as React.CSSProperties}><div><b>{dateText(p.date, view.lang)}</b><p className="s">{t([`أصول موجودة منه: ${p.assets.length}`, `Assets still here from it: ${p.assets.length}`])}</p></div><div className="act"><UndoImport lang={view.lang} id={p.id} assets={p.assets.length} later={later(p.assets)} /></div></div>)}</section> : null}</>;
}
