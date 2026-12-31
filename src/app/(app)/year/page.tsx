import Link from 'next/link';
import { StoryPicture } from '@/components/story';
import { Empty } from '@/components/ui';
import { progress } from '@/lib/goals';
import { snapshot } from '@/lib/ledger';
import { spanText, storyOf, yearsOf } from '@/lib/year';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadChallenges } from '@/server/store/challenges';
import { loadGoals } from '@/server/store/goals';
import { titled } from '@/server/title';

export const generateMetadata = titled(['حكاية السنة', 'Year in review']);
export default async function YearPage({ searchParams }: { searchParams: Promise<{ y?: string }> }) {
  const { person, portfolio, market, snapshots, totals, today, view, f } = await openBook(), { t } = f, [goals, challenges] = await asPerson(person.id, async q => [await loadGoals(q, person.id), await loadChallenges(q, person.id)] as const);
  const years = yearsOf(snapshots, today), asked = Number((await searchParams).y), year = years.includes(asked) ? asked : years[0]!, all = [...snapshots.filter(s => s.date < today), snapshot(portfolio, market, today)];
  const s = storyOf(year, { snapshots: all, portfolio, totals, goalsReached: goals.filter(g => progress(g, totals, market, today).done).length, challenges, today }, f);
  return <><div className="hero"><div><h1>{t(['حكاية السنة', 'Year in review'])}</h1><p className="s">{s ? t(spanText(s)) : year}</p></div>{years.length > 1 ? <nav className="pills" aria-label={t(['السنة', 'Year'])}>{years.map(y => <Link key={y} className="pill" href={`/year?y=${y}`} aria-current={y === year}>{y}</Link>)}</nav> : null}</div>
    {s?.facts.length ? <><div className="facts mb">{s.facts.map(x => <div className="card" key={x.key}><b className={x.tone === 'down' ? 'fact' : 'fact gold'}><bdi>{x.big}</bdi></b><p>{t(x.text)}</p></div>)}</div><section className="card"><StoryPicture lang={view.lang} year={year} span={t(spanText(s))} facts={s.facts} /></section>
      <p className="s gap">{t(['محسوبة من السجل اليومي ومعاملاتك.', 'Worked out from the daily record and your transactions.'])}{s.whole ? '' : ` ${t(['سجلك بدأ في نص السنة، فالحكاية من أول يوم مسجل.', 'Your record began during the year, so the story starts from its first day.'])}`}</p></>
      : <Empty art="lantern" title={t(['الحكاية لسه بتتكتب', 'The story is still being written'])} text={totals.missing.length ? t(['فيه أصل من غير سعر، فمش هنقدر نقارن. اكتب سعره وارجع.', 'Something has no price, so the days can’t be compared. Enter its price and come back.']) : t(['بنسجل لقطة كل يوم. ارجع كمان يوم أو اتنين، وهتلاقي أول سطر.', 'One record is kept each day. Come back in a day or two for the first line.'])} />}</>;
}
