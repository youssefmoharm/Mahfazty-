import type { Metadata } from 'next';
import Link from 'next/link';
import { saveZakat } from '@/app/actions/tools';
import { Sources } from '@/components/sources';
import { Empty, Num } from '@/components/ui';
import { dateText, type Pair } from '@/lib/i18n';
import { SOURCES, rateOfYear, zakat } from '@/lib/zakat';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadZakat } from '@/server/records';

export const metadata: Metadata = { title: 'الزكاة' };

export default async function ZakatPage() {
  const book = await openBook(), { person, portfolio, totals, market, f, view, today } = book, { t } = f, r = await asPerson(person.id, q => loadZakat(q, person.id));
  const top = <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link></>, title = t(['حاسبة الزكاة', 'Zakat calculator']);
  if (!totals.holdings.some(h => h.position.quantity.gt(0))) return <>{top}<h1 className="mb">{title}</h1><Empty title={t(['لسه مفيش أصول', 'No assets yet'])} text={t(['سجّل أصولك الأول، وهنحسب الزكاة منها.', 'Record your assets first, and zakat is worked out from them.'])}><Link className="btn p" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link></Empty></>;
  const z = zakat(portfolio, totals, market, r, today), row = (k: Pair, v: React.ReactNode) => <><dt>{t(k)}</dt><dd>{v}</dd></>, day = (d: string) => dateText(d, view.lang), rate = `${rateOfYear(r)}%`;
  const select = (name: string, label: Pair, value: string, options: [string, Pair][], hint?: Pair) => <div className="f"><label htmlFor={name}>{t(label)}</label><select id={name} name={name} defaultValue={value}>{options.map(([v, n]) => <option key={v} value={v}>{t(n)}</option>)}</select>{hint ? <span className="s">{t(hint)}</span> : null}</div>;
  const cash = totals.holdings.find(h => h.asset.category === 'cash' && h.asset.currency === 'EGP' && h.position.quantity.gt(0));
  const said = !z.nisab ? t(['مفيش سعر دهب أو فضة دلوقتي، فمش هنقدر نحسب النصاب.', 'There is no gold or silver price right now, so the threshold can’t be worked out.']) : !z.reached ? t(['أموالك اللي عليها زكاة أقل من النصاب، فمفيش زكاة واجبة دلوقتي.', 'Your zakatable wealth is below the threshold, so nothing is due now.'])
    : z.due.isZero() ? t([`وصلت النصاب، بس لسه مافاتش سنة.${z.next ? ` أول ميعاد ${day(z.next)}.` : ''}`, `You are above the threshold, but a year has not passed yet.${z.next ? ` The first date is ${day(z.next)}.` : ''}`]) : t(['ده المبلغ اللي حلّ ميعاده لحد النهارده.', 'This is what has fallen due up to today.']);
  return <>{top}
    <div className="hero"><div><h1>{title}</h1><div className="big">{z.nisab ? <><Num>{f.whole(z.due)}</Num> <small>{f.unit}</small></> : "—"}</div><p>{said}</p></div>{z.due.gt(0) && cash ? <div className="act"><Link className="btn p" href={`/transactions/new?type=withdraw&asset=${cash.asset.id}&amount=${z.due.toFixed(2)}&for=zakat`}>{t(['سجّل إنك طلّعتها', 'Record that you paid it'])}</Link></div> : null}</div>
    <div className="note mb"><span>{t(['ده حساب تقديري يساعدك، مش فتوى. راجع المبلغ مع دار الإفتاء أو عالم تثق فيه قبل ما تطلّعه.', 'This is an estimate to help you, not a religious ruling. Confirm the amount with a scholar you trust before paying.'])}</span></div>
    {z.missing.length ? <div className="note warn mb"><span>{t(['مش محسوب لأن مالوش سعر: ', 'Left out because there is no price: '])}{z.missing.join(t(['، ', ', ']))}</span></div> : null}
    <form action={saveZakat} style={{ maxWidth: 'none' }}><div className="cards">
      <section className="card"><h2>{t(['الحساب', 'How it adds up'])}</h2><dl>
        {row(['النصاب النهارده', 'Threshold today'], z.nisab ? <Num>{f.whole(z.nisab)}</Num> : '—')}{row(['أموال محسوبة', 'Wealth counted'], <Num>{f.whole(z.wealth)}</Num>)}{r.debts ? row(['ناقص اللي عليك', 'Less what you owe'], <Num>{f.whole(z.debts.neg())}</Num>) : null}{row(['الصافي قصاد النصاب', 'Net, against the threshold'], <Num>{f.whole(z.net)}</Num>)}
        {row(['فات عليه سنة', 'Held for a full year'], <Num>{f.whole(z.ready)}</Num>)}{row(['النسبة', 'Rate'], <Num>{rate}</Num>)}{row(['الزكاة الواجبة', 'Zakat due'], <Num>{f.whole(z.due)}</Num>)}</dl>
        {z.next && z.reached ? <p className="s" style={{ marginTop: 10 }}>{t([`الباقي أول ميعاد ليه ${day(z.next)}.`, `The rest starts falling due on ${day(z.next)}.`])}</p> : null}
        <p className="s" style={{ marginTop: 10 }}>{t(['التواريخ تقريبية، لأن السنة الهجرية محسوبة 354 يوم، واللي زوّدته على أصل بياخد تاريخ الأصل نفسه.', 'Dates are approximate: a lunar year is counted as 354 days, and additions to an asset take the asset’s own date.'])}</p></section>
      <section className="card"><h2>{t(['القواعد اللي اختلف فيها العلماء', 'Rules scholars differ on'])}</h2><div className="fields">
        {select('nisab', ['النصاب', 'Threshold'], r.nisab, [['gold21', ['85 جرام دهب عيار 21 (دار الإفتاء المصرية)', '85 g of 21K gold (Dar al-Ifta, Egypt)']], ['gold24', ['85 جرام دهب عيار 24', '85 g of 24K gold']], ['silver', ['595 جرام فضة', '595 g of silver']]])}
        {select('jewellery', ['دهب وفضة اللبس الشخصي', 'Jewellery you wear'], r.jewellery ? 'yes' : 'no', [['no', ['مش عليه زكاة (دار الإفتاء المصرية)', 'Not counted (Dar al-Ifta, Egypt)']], ['yes', ['عليه زكاة', 'Counted']]])}
        {select('savings', ['شهادات البنك', 'Bank certificates'], r.savings, [['principal', ['من المبلغ الأصلي (الأصل عند دار الإفتاء)', 'On the money itself (Dar al-Ifta’s main view)']], ['income', ['10% من العائد', '10% of the interest']]], ['رأي الـ10% للي عايش من العائد ويتضرر لو الأصل نقص.', 'The 10% view is for someone who lives on the interest and would be harmed if the money itself shrank.'])}
        {select('dates', ['الميعاد', 'When it falls due'], r.dates, [['each', ['كل أصل بعد سنة من تاريخ شراه', 'Each asset, a year after you bought it']], ['together', ['كله مع بعض في يوم واحد', 'Everything together on one day']]])}
        <div className="f"><label htmlFor="since">{t(['فلوسك عدّت النصاب من إمتى؟', 'Since when have you had at least the threshold?'])}</label><input id="since" name="since" type="date" max={today} defaultValue={r.since ?? ''} /><span className="s">{t(['بيتحسب منه ميعاد النقد والأصول اللي مالهاش تاريخ شرا. لو سبته فاضي بنبدأ من أول معاملة مسجلة.', 'Sets the date for cash and for assets without a purchase date. Left empty, it starts from the first recorded transaction.'])}</span></div>
        {select('debts', ['الديون اللي عليك', 'What you owe'], r.debts ? 'yes' : 'no', [['yes', ['تتخصم الأول', 'Taken off first']], ['no', ['ما تتخصمش', 'Not taken off']]])}
        {select('year', ['السنة', 'Year'], r.year, [['lunar', ['هجرية، 2.5%', 'Lunar, 2.5%']], ['solar', ['ميلادية، 2.577%', 'Solar, 2.577%']]])}</div></section>
      <section className="card wide"><h2>{t(['إيه اللي محسوب؟', 'What is counted'])}</h2><p className="s">{t(['العقارات والأصول التانية بتتحسب بس لو معاك عشان تبيعها. الأسهم بتتحسب لو للمتاجرة. الفلوس اللي سلّفتها زكاتها عن سنة واحدة لما ترجعلك، حسب دار الإفتاء. غيّر العلامة حسب حالتك.', 'Property and other belongings count only if you hold them to sell. Shares count if you trade them. Money you lent is counted for one year once it comes back, by Dar al-Ifta’s view. Change the ticks to fit you.'])}</p>
        {z.lines.map(({ h, counted, on, ready, tenth }) => <label className="item pickrow" key={h.asset.id}><span><input type="checkbox" name="pick" value={h.asset.id} defaultChecked={counted} /><input type="hidden" name="shown" value={h.asset.id} /><input type="hidden" name={`was-${h.asset.id}`} value={counted ? 'yes' : 'no'} />{h.asset.id in r.picks ? <input type="hidden" name={`own-${h.asset.id}`} value="yes" /> : null}<b>{h.asset.name}</b></span><b className="n">{f.whole(h.value!)}</b>
          <span className="s">{!counted ? t(['مش محسوب', 'Not counted']) : ready ? t(['فات عليه سنة', 'A year has passed']) : t([`ميعاده ${day(on!)}`, `Due on ${day(on!)}`])}</span><span className="s">{tenth ? <>{t(['عُشر العائد: ', 'A tenth of its interest: '])}<Num>{f.whole(tenth)}</Num></> : null}</span></label>)}
        <div className="act gap"><button className="btn p">{t(['احفظ واحسب', 'Save and work it out'])}</button></div></section>
      <section className="card wide"><h2>{t(['المصادر', 'Sources'])}</h2><p className="s">{t(['الاختيارات الأساسية من فتاوى منشورة على موقع دار الإفتاء المصرية:', 'The defaults follow fatwas published by Egypt’s Dar al-Ifta:'])}</p>{SOURCES.map(([n, u]) => <p key={u}><a className="back" href={u} target="_blank" rel="noreferrer">{t(n)}</a></p>)}</section>
    </div></form><Sources book={book} /></>;
}
