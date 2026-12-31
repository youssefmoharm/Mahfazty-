import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PlanItems, PlanSettings, RepeatPlan } from '@/components/plans';
import { Num } from '@/components/ui';
import { dateText, monthsText } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { PAYER, STARTERS, planState, season } from '@/lib/plans';
import { addMonths } from '@/lib/savings';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadPlanners } from '@/server/store/planners';
import { titled } from '@/server/title';

export const generateMetadata = titled(['الخطة', 'Plan']);
export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { person, today, view, f } = await openBook(), { t } = f, p = (await asPerson(person.id, q => loadPlanners(q, person.id))).find(x => x.id === id); if (!p) notFound();
  const s = planState(p, today), n = s.planned.gt(0) ? Math.min(100, s.paid.div(s.planned).times(100).toNumber()) : 0, compared = p.items.filter(i => i.last !== null), next = p.kind === 'season' && p.dueOn ? season(addMonths(p.dueOn, 6)) : null;
  return <><Link className="back" href="/plans">{t(['الخطط', 'Plans'])}</Link>
    <section className="hero panel"><div><h1 className="lab">{p.name}</h1>{s.done ? <div className="big">{t(['كله اتدفع', 'All paid'])}</div> : <><div className="big"><Num>{f.whole(s.monthly ?? s.toSave)}</Num> <small>{f.unit}</small></div><p>{s.monthly ? s.monthly.gt(0) ? t([`تحوّشها كل شهر، لمدة ${monthsText(s.months!)[0]}`, `to save each month, for ${monthsText(s.months!)[1]}`]) : t(['اللي على جنب يكفي كل اللي جاي', 'What you set aside covers everything ahead']) : t(['فاضل تحوّشهم. حدد ميعاد عشان نقولك كام كل شهر.', 'left to save. Set a date to see how much a month.'])}</p></>}</div>
      <div className="tot"><div className="s">{t(['المتوقع كله', 'Expected in all'])}<b><Num>{f.whole(s.planned)}</Num></b></div><div className="s">{t(['اتدفع', 'Paid'])}<b><Num>{f.whole(s.paid)}</Num></b></div><div className="s">{t(['فاضل يتدفع', 'Left to pay'])}<b><Num>{f.whole(s.left)}</Num></b></div></div>
      <div className="changes one"><div className="meter" role="img" aria-label={t([`اتدفع ${n.toFixed(0)}%`, `${n.toFixed(0)}% paid`])}><i style={{ width: `${n}%` }} /></div>{s.over.gt(0) ? <p className="s">{t(['صرفت زيادة عن المتوقع بـ', 'You spent more than planned by '])}<Num>{f.whole(s.over)}</Num> {f.unit}.</p> : null}{s.late.length ? <p className="s">{t(['ميعاده جه ولسه ما اتدفعش: ', 'Due and not paid yet: '])}{s.late.map(i => i.name).join(t(['، ', ', ']))}</p> : null}</div></section>
    <div className="cols"><div className="stack"><section className="card"><h2>{t(['البنود', 'Items'])}</h2><PlanItems view={view} today={today} plan={p} /><p className="s gap">{t(['اللي بتعلّم عليه هنا مش بيخصم من حساباتك. لو دفعت من حساب مسجل، ', 'Ticking something here does not take money out of your accounts. If you paid from a recorded account, '])}<Link className="link" href="/transactions/new?type=withdraw">{t(['سجّل السحب', 'record the withdrawal'])}</Link>.</p></section></div>
      <div className="stack">
        {p.kind === 'wedding' && s.payers.length ? <section className="card"><h2>{t(['مين بيدفع إيه', 'Who pays what'])}</h2>{s.payers.map(x => <div className="item" key={x.payer}><b>{t(PAYER[x.payer])}</b><b className="n">{f.whole(x.planned)}</b><span className="s" /><span className="s">{t(['فاضل ', 'Left '])}<Num>{f.whole(D.max(0, x.planned.minus(x.paid)))}</Num></span></div>)}</section> : null}
        {compared.length ? <section className="card"><h2>{t(p.kind === 'season' ? ['مقارنة بالسنة اللي فاتت', 'Compared with last year'] : ['مقارنة بالمرة اللي فاتت', 'Compared with last time'])}</h2>{compared.map(i => { const now = D.max(i.planned, i.paid), d = now.minus(i.last!); return <div className="item" key={i.id}><b>{i.name}</b><b className="n">{f.whole(now)}</b><span className="s">{t(['كان ', 'Was '])}<Num>{f.whole(i.last!)}</Num></span><span className="s">{d.isZero() ? t(['زي ما هو', 'The same']) : <><Num>{f.signed(d)}</Num>{` (${d.lt(0) ? '−' : '+'}${f.percent(d.div(i.last!).times(100), 0)})`}</>}</span></div>; })}</section> : null}
        <section className="card"><h2>{t(['التحويش والميعاد', 'Savings and date'])}</h2>{s.toSave.lt(s.left) ? <p className="s mb">{t(['من اللي فاضل، نصيبك ', 'Of what is left, your share is '])}<Num>{f.whole(s.share)}</Num>{t(['، وفاضل تحوّش ', ', and you still need '])}<Num>{f.whole(s.toSave)}</Num>.</p> : null}{s.lastDay && s.lastDay > today ? <p className="s mb">{t(['آخر ميعاد: ', 'Last day: '])}{dateText(s.lastDay, view.lang)}</p> : null}<PlanSettings key={`${p.saved}${p.dueOn}${p.mine}${p.name}`} lang={view.lang} today={today} plan={p} /></section>
        {p.kind === 'wedding' || !p.items.length ? null : <section className="card"><h2>{t(['السنة الجاية', 'Next year'])}</h2><p className="s mb">{t(['نفس البنود، واللي صرفته السنة دي يبقى رقم المقارنة.', 'The same items, with what you spent this year as the figure to compare with.'])}</p><RepeatPlan lang={view.lang} today={today} plan={p} name={next ? `${t(STARTERS.season.name)} ${next.year}` : p.name} dueOn={next?.ramadan ?? (p.dueOn ? addMonths(p.dueOn, 12) : '')} /></section>}
      </div></div></>;
}
