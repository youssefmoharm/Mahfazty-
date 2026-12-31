import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Num } from '@/components/ui';
import { SellGold } from '@/components/what-if';
import { dateText, momentText, purityName } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['لو بعته؟', 'If you sold it?']);
export default async function Sell({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { totals, view, f } = await openBook(), { t } = f, h = totals.holdings.find(x => x.asset.id === id);
  if (!h || h.asset.unit !== 'gram' || !h.position.quantity.gt(0)) notFound();
  const { asset: a, position: p } = h, perGram = h.value?.div(p.quantity), purity = purityName(a);
  return <><Link className="back" href={`/assets/${id}`}>{a.name}</Link><h1>{t(['لو بعته النهارده؟', 'If you sold it today?'])}</h1>
    {perGram ? <><p className="s mb">{t(['سعر الجرام النهارده ', 'Today’s price a gram: '])}<Num>{f.price(perGram.toDecimalPlaces(2))}</Num> {t(['جنيه', 'pounds'])}{h.pricedOn ? `${t(['، ', ', '])}${h.source === 'market' ? momentText(h.pricedOn, view.lang) : dateText(h.pricedOn, view.lang)}` : ''}</p>
      <SellGold view={view} grams={p.quantity.toFixed()} price={perGram.toFixed()} costPerGram={p.cost?.div(p.quantity).toFixed() ?? null} purity={purity ? t(purity) : ''} />
      <div className="note gap"><span>{t(['الأرقام دي للمعلومة، مش نصيحة تبيع أو تستنى. المصنعية اللي دفعتها غالبًا مش بترجع، وسعر المحل ممكن يختلف عن السعر هنا.', 'These figures are for information, not advice to sell or wait. The making charge usually does not come back, and a shop’s price may differ from the one here.'])}</span></div>
      <div className="act gap"><Link className="btn" href={`/transactions/new?type=sell&asset=${id}`}>{t(['بعته فعلًا؟ سجّل البيع', 'Already sold? Record it'])}</Link></div></> : <div className="note warn"><span>{t(['مفيش سعر للجرام دلوقتي.', 'There is no price a gram right now.'])}</span></div>}</>;
}
