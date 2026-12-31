import Link from 'next/link';
import { MixForm } from '@/components/checkup';
import { Dot, Num } from '@/components/ui';
import { mixLines, mixNow } from '@/lib/checkup';
import { CATEGORY } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadCheckup } from '@/server/store/checkup';
import { titled } from '@/server/title';

export const generateMetadata = titled(['التوزيع اللي عايزه', 'The split you want']);
export default async function MixPage() {
  const { person, totals, view, today, f } = await openBook(), { t } = f, c = await asPerson(person.id, q => loadCheckup(q, person.id)), lines = mixLines(c, totals);
  return <><Link className="back" href="/checkup">{t(['كشف على فلوسك', 'Money check-up'])}</Link><h1>{t(['التوزيع اللي عايزه', 'The split you want'])}</h1><p className="s mb">{t(['أنت اللي بتختار النسب. إحنا بنحسب الفرق بس، ودي مش نصيحة استثمار.', 'You choose the shares. We only work out the difference, and this is not investment advice.'])}</p>
    <div className="cols"><div className="stack">
      {lines.length ? <section className="card"><h2>{t(['دلوقتي مقابل هدفك', 'Now against your target'])}</h2>{lines.map(l => <div className="drift" key={l.category}><div className="head"><b><Dot c={l.category} /> {t(CATEGORY[l.category])}</b><span><b><Num>{f.percent(l.now, 0)}</Num></b> <span className="s">{t(['وهدفك ', 'target '])}<Num>{l.target}%</Num></span></span></div>
        <div className="aim" role="img" aria-label={t([`${l.now.toFixed(0)}% دلوقتي، والهدف ${l.target}%`, `${l.now.toFixed(0)}% now, target ${l.target}%`])}><i style={{ width: `${Math.min(100, l.now.toNumber())}%` }} /><em style={{ insetInlineStart: `min(calc(100% - 3px), ${l.target}%)` }} /></div>
        <p className={l.off ? '' : 's'}>{l.diff.abs().lt(0.5) ? t(['مظبوط.', 'On target.']) : <>{l.off ? <b>{t(['بعد عن هدفك. ', 'Away from your target. '])}</b> : null}{l.amount.gt(0) ? t(['ناقصه ', 'Short by ']) : t(['زيادة ', 'Over by '])}<Num>{f.whole(l.amount.abs())}</Num> {f.unit}</>}</p></div>)}</section>
        : <section className="card"><p className="s">{totals.totalAssets.gt(0) ? t(['اختار النسب، وهنا هتشوف أنت فين منها.', 'Choose your shares and see here how close you are.']) : t(['سجّل أول أصل الأول، وبعدها هتشوف الفرق هنا.', 'Record your first asset, then see the difference here.'])}</p></section>}
      {totals.missing.length ? <div className="note warn"><span>{t(['مش محسوب لأن مالوش سعر: ', 'Not counted, no price: '])}{totals.missing.map(m => m.name).join(t(['، ', ', ']))}</span></div> : null}
    </div><div className="stack"><section className="card"><h2>{t(c.mix ? ['عدّل النسب', 'Change the shares'] : ['اختار النسب', 'Choose the shares'])}</h2><MixForm key={JSON.stringify(c.mix)} lang={view.lang} today={today} mix={c.mix} now={mixNow(totals)} drift={c.drift} /></section></div></div></>;
}
