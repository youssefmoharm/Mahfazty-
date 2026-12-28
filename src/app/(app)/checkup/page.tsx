import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckupForm } from '@/components/checkup';
import { Dot, Num } from '@/components/ui';
import { FULL, NONE, OF, fund, mixLines, score, type Part } from '@/lib/checkup';
import { CATEGORY, monthsText, type Pair } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadCheckup } from '@/server/records';

export const metadata: Metadata = { title: 'كشف على فلوسك' };
export default async function CheckupPage() {
  const { person, totals, view, today, f } = await openBook(), { t } = f, c = await asPerson(person.id, q => loadCheckup(q, person.id)), e = fund(c, totals), s = score(c, totals, f), lines = mixLines(c, totals), off = lines.filter(l => l.off);
  const about = (x: D) => { const n = x.toDecimalPlaces(1); return n.isInteger() && n.gt(0) && n.lte(1000) ? monthsText(n.toNumber()) : [`${f.price(n)} شهر`, `${f.price(n)} months`] as Pair; };
  const says = (p: Part): Pair => (p.key === 'savings' ? [`الكاش يكفيك ${about(p.now)[0]}، وهدفك ${monthsText(c.months)[0]}.`, `Your cash covers ${about(p.now)[1]}. Your target is ${c.months}.`] : p.key === 'debts' ? p.now.isZero() ? ['مفيش عليك ديون مسجلة.', 'You have no recorded debts.'] : [`اللي عليك ${f.percent(p.now, 0)} من أصولك.`, `You owe ${f.percent(p.now, 0)} of what you own.`] : [`أكبر نوع عندك ${f.percent(p.now, 0)} من أصولك.`, `Your largest kind is ${f.percent(p.now, 0)} of your assets.`]);
  const head = <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['كشف على فلوسك', 'Money check-up'])}</h1><p className="s mb">{t(['درجة واحدة، وفلوسك تكفيك كام شهر، وتوزيعك ماشي زي ما عايز ولا لأ.', 'One score, how many months your money lasts, and whether your split is where you want it.'])}</p></>;
  if (!e) return <>{head}<section className="card"><h2>{t(['سؤال واحد ونبدأ', 'One question to start'])}</h2><CheckupForm lang={view.lang} today={today} now={c} /></section></>;
  return <>{head}
    {totals.missing.length ? <div className="note warn mb"><span>{t(['فيه حاجات مالهاش سعر فمش محسوبة هنا: ', 'Not counted here, because they have no price: '])}{totals.missing.map(m => m.name).join(t(['، ', ', ']))}</span></div> : null}
    <div className="cols"><div className="stack">
      {s ? <section className="card"><h2>{t(['درجتك', 'Your score'])}</h2><div className="scorehead"><p className="big"><Num>{s.points}</Num> <small>{t(['من 100', 'out of 100'])}</small></p><span className="chip ok" style={{ '--b': `var(--${s.tone}-soft)`, '--f': `var(--${s.tone})` } as React.CSSProperties}>{t(s.level)}</span></div>
        <div className="stepbox"><b>{t(['الخطوة الجاية', 'Your next step'])}</b><p>{t(s.step.text)}</p><Link className="btn p" href={s.step.href}>{t(s.step.action)}</Link></div>
        {s.parts.map(p => <div className="scorepart" key={p.key}><div className="head"><b>{t(p.name)}</b><b><Num>{p.points} / {p.of}</Num></b></div><div className="meter" role="img" aria-label={t([`${p.points} من ${p.of}`, `${p.points} out of ${p.of}`])}><i style={{ width: `${(p.points / p.of) * 100}%` }} /></div><p className="s">{t(says(p))}</p></div>)}
        <details className="more gap"><summary>{t(['الدرجة بتتحسب إزاي؟', 'How is the score worked out?'])}</summary><ul className="plain-list s">
          <li>{t([`${OF.savings} درجة للكاش: كاملة لما يغطي ${monthsText(c.months)[0]} من مصروفك.`, `${OF.savings} points for cash: all of them once it covers ${c.months} months of your spending.`])}</li>
          <li>{t([`${OF.debts} درجة للديون: كاملة لحد ${FULL.debts}% من أصولك، وبتقل لحد ما تخلص عند ${NONE.debts}%.`, `${OF.debts} points for debts: all of them up to ${FULL.debts}% of your assets, falling to none at ${NONE.debts}%.`])}</li>
          <li>{t([`${OF.spread} درجة للتنوّع: كاملة لو أكبر نوع ${FULL.spread}% أو أقل، وبتقل لحد ما تخلص عند ${NONE.spread}%.`, `${OF.spread} points for spread: all of them when your largest kind is ${FULL.spread}% or less, falling to none at ${NONE.spread}%.`])}</li>
          <li>{t(['دي قاعدة بسيطة من محفظتى عشان تتابع نفسك. مش مقياس رسمي ولا نصيحة استثمار.', 'This is Mahfazty’s own simple rule for following yourself over time. It is not an official measure or investment advice.'])}</li></ul></details></section>
        : <section className="card"><h2>{t(['درجتك', 'Your score'])}</h2><p className="s mb">{t(['سجّل أول أصل عشان نحسبها.', 'Record your first asset and we will work it out.'])}</p><Link className="btn p" href="/assets/new">{t(['أضف أصل', 'Add an asset'])}</Link></section>}
    </div><div className="stack">
      <section className="card" id="fund"><h2>{t(['صندوق الطوارئ', 'Emergency fund'])}</h2><p className="total"><Num>{f.price(e.months.toDecimalPlaces(1))}</Num> <span className="s">{t([e.months.gte(3) && e.months.lte(10) && e.months.toDecimalPlaces(1).isInteger() ? 'شهور لو الدخل وقف' : 'شهر لو الدخل وقف', e.months.toDecimalPlaces(1).eq(1) ? 'month if your income stopped' : 'months if your income stopped'])}</span></p>
        <div className="meter" role="img" aria-label={`${e.target.gt(0) ? Math.min(100, e.cash.div(e.target).times(100).toNumber()).toFixed(0) : 0}%`}><i style={{ width: `${Math.min(100, e.cash.div(e.target).times(100).toNumber())}%` }} /></div>
        <dl><dt>{t(['معاك كاش', 'Cash you have'])}</dt><dd><Num>{f.whole(e.cash)}</Num></dd><dt>{t([`مصروف ${monthsText(c.months)[0]}`, `${c.months} months of spending`])}</dt><dd><Num>{f.whole(e.target)}</Num></dd>{e.left.gt(0) ? <><dt>{t(['محتاج تزوّد', 'Still to add'])}</dt><dd><Num>{f.whole(e.left)}</Num></dd></> : null}</dl>
        {e.left.isZero() ? <p className="good gap">{t(['كامل. أي زيادة تقدر توجّهها لهدف تاني.', 'It is full. Anything more can go to another goal.'])}</p> : <div className="act gap"><Link className="btn" href="/goals/new?for=emergency">{t(['اعملها هدف', 'Make it a goal'])}</Link><Link className="btn t" href="/learn/emergency-fund">{t(['يعني إيه صندوق طوارئ؟', 'What is an emergency fund?'])}</Link></div>}
        {e.locked.gt(0) ? <p className="s gap">{t([`عندك كمان ${f.whole(e.locked)} في شهادات وجمعيات. مش محسوبة لأنها مش بترجع كاش في نفس اليوم.`, `You also have ${f.whole(e.locked)} in certificates and circles. It is not counted, because it does not turn into cash the same day.`])}</p> : null}
        <details className="more gap"><summary>{t(['غيّر مصروفك أو عدد الشهور', 'Change your spending or the months'])}</summary><div className="gap"><CheckupForm key={`${c.monthly}${c.months}`} lang={view.lang} today={today} now={c} /></div></details></section>
      <section className="card"><div className="ghead mb"><h2>{t(['التوزيع اللي عايزه', 'The split you want'])}</h2>{lines.length ? <Link className="back" href="/checkup/mix">{t(['التفاصيل', 'Details'])}</Link> : null}</div>
        {lines.length ? <><p className={off.length ? '' : 'good'}>{off.length ? t([`${off.length === 1 ? 'نوع واحد بعد' : off.length === 2 ? 'نوعين بعدوا' : `${off.length} أنواع بعدت`} عن هدفك ${c.drift}% أو أكتر.`, `${off.length === 1 ? 'One kind is' : `${off.length} kinds are`} ${c.drift}% or more away from your target.`]) : t(['ماشي زي ما اخترت.', 'It is where you want it.'])}</p>{lines.slice(0, 4).map(l => <div className="row" key={l.category}><Dot c={l.category} /><span>{t(CATEGORY[l.category])}</span><b><Num>{f.percent(l.now, 0)}</Num></b><span className="s">{t(['من ', 'of '])}<Num>{l.target}%</Num></span></div>)}</>
          : <><p className="s mb">{t(['مثلًا 40% دهب و30% كاش. وهنقولك لما تبعد عنه.', 'For example 40% gold and 30% cash. We tell you when you move away from it.'])}</p><Link className="btn" href="/checkup/mix">{t(['حدد توزيعك', 'Choose your split'])}</Link></>}</section>
    </div></div></>;
}
