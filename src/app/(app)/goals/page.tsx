import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, Num } from '@/components/ui';
import { progress, shared } from '@/lib/goals';
import { dateText } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadGoals } from '@/server/records';

export const metadata: Metadata = { title: 'الأهداف' };

export default async function Goals() {
  const { person, portfolio, totals, market, view, today, f } = await openBook(), { t } = f, goals = await asPerson(person.id, q => loadGoals(q, person.id)), twice = [...shared(goals)].map(id => portfolio.assets.find(a => a.id === id)?.name).filter(Boolean);
  const add = <Link className="btn p" href="/goals/new">{t(['أضف هدف', 'Add a goal'])}</Link>;
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link>
    {goals.length ? <><div className="hero"><h1>{t(['الأهداف', 'Goals'])}</h1><div className="act">{add}</div></div>
      {twice.length ? <div className="note mb"><span>{t([`محسوب في أكتر من هدف: ${twice.join('، ')}. نفس الفلوس مش هتكفي الاتنين.`, `Counted towards more than one goal: ${twice.join(', ')}. The same money can’t pay for both.`])}</span></div> : null}
      <div className="cards">{goals.map(g => { const p = progress(g, totals, market, today), n = p.percent?.toDecimalPlaces(p.percent.lt(10) ? 1 : 0, 1).toFixed();
        return <section className="card" key={g.id}><div className="head"><h2>{g.name}</h2><Link className="back" href={`/goals/${g.id}`} aria-label={t([`عدّل ${g.name}`, `Edit ${g.name}`])}>{t(['عدّل', 'Edit'])}</Link></div>
          {p.target ? <><div className="meter" role="img" aria-label={`${n}%`}><i style={{ width: `${p.percent!.toFixed(2)}%` }} /></div><p><b className="n">{n}%</b> {p.done ? t(['مبروك، وصلت لهدفك', 'You have reached it']) : null}</p>
            <dl><dt>{t(['معاك', 'You have'])}</dt><dd><Num>{f.whole(p.saved)}</Num></dd><dt>{t(['الهدف', 'Target'])}</dt><dd><Num>{f.whole(p.target)}</Num></dd>{p.done ? null : <><dt>{t(['فاضل', 'Left'])}</dt><dd><Num>{f.whole(p.left!)}</Num></dd></>}
              {g.dueOn ? <><dt>{t(['الميعاد', 'By'])}</dt><dd>{dateText(g.dueOn, view.lang)}</dd></> : null}{p.monthly ? <><dt>{t(['محتاج توفّر في الشهر', 'To save each month'])}</dt><dd><Num>{f.whole(p.monthly)}</Num></dd></> : null}</dl></> : <p className="s">{t(['مفيش سعر لعملة الهدف دلوقتي.', 'There is no rate for this goal’s currency right now.'])}</p>}
          {p.late ? <p className="s">{t(['الميعاد عدّى. ممكن تعدّله.', 'The date has passed. You can change it.'])}</p> : null}{p.missing.length ? <p className="s">{t(['مالوش سعر فمش محسوب: ', 'Not counted, no price: '])}{p.missing.join(t(['، ', ', ']))}</p> : null}{g.assets.length ? null : <p className="s">{t(['ماخترتش أصول للهدف ده لسه.', 'No assets are chosen for this goal yet.'])}</p>}</section>; })}</div>
      <p className="s gap">{t(['التقدم محسوب بقيمة الأصول النهارده، والتوفير الشهري من غير أي ربح متوقع.', 'Progress uses today’s value, and the monthly amount assumes no future gains.'])}</p></>
      : <><h1 className="mb">{t(['الأهداف', 'Goals'])}</h1><Empty title={t(['لسه مفيش أهداف', 'No goals yet'])} text={t(['حدد مبلغ لعربية أو شقة أو أي حاجة، واختار أصولك اللي بتحوّش بيها، وهنقولك وصلت لفين.', 'Set an amount for a car, a home or anything else, choose the assets you are saving in, and see how far along you are.'])}>{add}</Empty></>}</>;
}
