import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon, type IconName } from '@/components/icons';
import { Num } from '@/components/ui';
import { dateText, type Pair } from '@/lib/i18n';
import { planState, type PlanKind } from '@/lib/plans';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadPlanners } from '@/server/records';

export const metadata: Metadata = { title: 'خطط المناسبات' };
const NEW: [PlanKind, IconName, Pair, Pair][] = [
  ['wedding', 'rings', ['فرح وجهاز', 'Wedding and gehaz'], ['التكاليف، ومين بيدفع إيه، وفاضل تحوّش كام', 'The costs, who pays what, and what is left to save']],
  ['school', 'school', ['مصاريف مدارس', 'School fees'], ['الترمات الجاية، وتحط كام على جنب كل شهر', 'The coming terms, and what to put aside each month']],
  ['season', 'moon', ['رمضان والعيد', 'Ramadan and Eid'], ['خطط للموسم وقارنه بالسنة اللي فاتت', 'Plan the season and compare it with last year']],
];
export default async function Plans() {
  const { person, today, view, f } = await openBook(), { t } = f, plans = await asPerson(person.id, q => loadPlanners(q, person.id));
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['خطط المناسبات والمدارس', 'Wedding, school and Eid plans'])}</h1><p className="s mb">{t(['اكتب المصاريف المتوقعة، ونقولك تحوّش كام كل شهر.', 'Write down the expected costs and see how much to save each month.'])}</p>
    {plans.length ? <div className="cards">{plans.map(p => { const s = planState(p, today), n = s.planned.gt(0) ? Math.min(100, s.paid.div(s.planned).times(100).toNumber()) : 0; return <section className="card" key={p.id}><div className="head"><h2><Link href={`/plans/${p.id}`}>{p.name}</Link></h2><Link className="back" href={`/plans/${p.id}`} aria-label={t([`افتحها: ${p.name}`, `Open ${p.name}`])}>{t(['افتحها', 'Open'])}</Link></div>
        <div className="meter" role="img" aria-label={t([`اتدفع ${n.toFixed(0)}%`, `${n.toFixed(0)}% paid`])}><i style={{ width: `${n}%` }} /></div>
        <dl><dt>{t(['فاضل يتدفع', 'Left to pay'])}</dt><dd><Num>{f.whole(s.left)}</Num></dd>{s.monthly?.gt(0) ? <><dt>{t(['حوّش كل شهر', 'Save each month'])}</dt><dd><Num>{f.whole(s.monthly)}</Num></dd></> : null}{s.next ? <><dt>{t(['الدفعة الجاية', 'Next payment'])}</dt><dd>{dateText(s.next.dueOn!, view.lang)}</dd></> : null}</dl></section>; })}</div> : null}
    <section className="toolgroup"><h2>{t(plans.length ? ['ابدأ خطة تانية', 'Start another plan'] : ['تبدأ بإيه؟', 'What are you planning?'])}</h2><div className="toolgrid">{NEW.map(([k, icon, name, text]) => <Link key={k} className="line" href={`/plans/new?kind=${k}`}><span className="tile"><Icon n={icon} /></span><span><b>{t(name)}</b><span className="s">{t(text)}</span></span><Icon n="chevron" size={18} /></Link>)}</div></section></>;
}
