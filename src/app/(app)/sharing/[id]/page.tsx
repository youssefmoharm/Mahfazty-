import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Leave } from '@/components/sharing';
import { Sources } from '@/components/sources';
import { Dot, Num } from '@/components/ui';
import { isId } from '@/lib/entry';
import { sharedView } from '@/lib/family';
import { CATEGORY } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { sharedRecords } from '@/server/family';
import { titled } from '@/server/title';

export const generateMetadata = titled(['عرض العيلة', 'Family view']);

export default async function SharedPortfolio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, book = await openBook(), { person, market, view, f } = book, { t } = f, r = isId(id) ? await sharedRecords(person, id) : null;
  if (!r) notFound();
  const v = sharedView(r, market), list = [...v.holdings].sort((a, b) => (b.value?.toNumber() ?? 0) - (a.value?.toNumber() ?? 0));
  return <><Link className="back" href="/sharing">{t(['عرض العيلة', 'Family view'])}</Link>
    <div className="hero"><div><h1>{t([`اللي بيشاركه ${r.owner}`, `Shared by ${r.owner}`])}</h1><div className="big"><Num>{f.whole(v.total)}</Num> <small>{f.unit}</small></div><p className="s">{t(['مجموع الأصول اللي اختار يشاركها بس، مش كل ثروته. بتشوفها من غير ما تقدر تغيّر حاجة.', 'The total of only what they chose to share, not all their wealth. You can look but not change anything.'])}</p></div></div>
    <section className="card">{list.length ? list.map(h => <div className="item" key={h.asset.id}><b><Dot c={h.asset.category} /> {h.asset.name}</b><b className="n">{h.value ? f.whole(h.value) : '—'}</b><span className="s">{t(CATEGORY[h.asset.category])}</span><span className="s">{h.value ? '' : t(['مالوش سعر', 'No price'])}</span></div>) : <p className="s">{t(['مفيش أصول متشاركة دلوقتي.', 'Nothing is shared right now.'])}</p>}</section>
    <div className="act gap"><Leave id={id} lang={view.lang} word={t(['مش عايز أشوفها تاني', 'Stop seeing this'])} /></div><Sources book={book} /></>;
}
