import type { Metadata } from 'next';
import Link from 'next/link';
import { ChallengeForm, DeleteChallenge, Weeks } from '@/components/challenges';
import { Icon } from '@/components/icons';
import { Num } from '@/components/ui';
import { challengeState } from '@/lib/challenges';
import { dateText, weeksText } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadChallenges } from '@/server/records';

export const metadata: Metadata = { title: 'تحديات التوفير' };
export default async function Challenges() {
  const { person, view, today, f } = await openBook(), { t } = f, list = await asPerson(person.id, q => loadChallenges(q, person.id));
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['تحديات التوفير', 'Savings challenges'])}</h1><p className="s mb">{t(['مبلغ صغير كل أسبوع، وعلّم عليه. المهم ما تقطعش.', 'A small amount every week, ticked off. The point is not to break the streak.'])}</p>
    <div className="cols"><div className="stack">{list.map(c => { const s = challengeState(c, today), n = s.saved.div(s.goal).times(100).toNumber(); return <section className="card" key={c.id}><div className="head"><h2>{c.name}</h2><span className={`streak${s.streak ? ' on' : ''}`}><Icon n="flame" size={18} />{s.streak ? t([`${weeksText(s.streak)[0]} ورا بعض`, `${weeksText(s.streak)[1]} in a row`]) : t(['ابدأ السلسلة', 'Start your streak'])}</span></div>
        <div className="meter" role="img" aria-label={`${n.toFixed(0)}%`}><i style={{ width: `${n}%` }} /></div><p className="mb"><b><Num>{f.whole(s.saved)}</Num></b> <span className="s">{t(['من ', 'of '])}<Num>{f.whole(s.goal)}</Num> {f.unit}</span></p>
        {s.finished ? <p className="good mb">{t(['مبروك، خلصت التحدي كله.', 'Well done, you finished the whole challenge.'])}</p> : s.now === 0 ? <p className="s mb">{t([`يبدأ ${dateText(c.startsOn, 'ar')}.`, `Starts on ${dateText(c.startsOn, 'en')}.`])}</p> : s.missed.length ? <p className="s mb">{t([`فاتك ${weeksText(s.missed.length)[0]}. لو حوّشت متأخر، علّم على الأسبوع بردو.`, `${weeksText(s.missed.length)[1]} missed. If you saved late, you can still tick it.`])}</p> : null}
        <Weeks c={c} view={view} now={s.now} /><div className="act gap"><Link className="btn t" href="/transactions/new?type=deposit">{t(['سجّل الإيداع في حسابك', 'Record the deposit'])}</Link><DeleteChallenge id={c.id} lang={view.lang} /></div></section>; })}
      {list.length ? <p className="s">{t(['العلامة هنا للتشجيع بس، ومش بتغيّر أرصدتك.', 'Ticks here are only for encouragement and do not change your balances.'])}</p> : null}</div>
      <div className="stack"><section className="card"><h2>{t(list.length ? ['تحدي جديد', 'New challenge'] : ['ابدأ أول تحدي', 'Start your first challenge'])}</h2><ChallengeForm view={view} today={today} /></section></div></div></>;
}
