import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DeleteGoal, GoalForm } from '@/components/goal-form';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadGoals } from '@/server/store/goals';
import { titled } from '@/server/title';

export const generateMetadata = titled(['عدّل الهدف', 'Edit goal']);
export default async function EditGoal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { person, totals, view, today, f } = await openBook(), { t } = f, goal = (await asPerson(person.id, q => loadGoals(q, person.id))).find(g => g.id === id);
  if (!goal) notFound();
  return <><Link className="back" href="/goals">{t(['الأهداف', 'Goals'])}</Link><h1 className="mb">{t(['عدّل الهدف', 'Edit goal'])}</h1><GoalForm lang={view.lang} today={today} goal={goal} assets={totals.holdings.filter(h => h.position.quantity.gt(0)).map(h => ({ id: h.asset.id, name: h.asset.name, value: h.value ? f.whole(h.value) : '—' }))} /><div className="act gap"><DeleteGoal id={id} lang={view.lang} /></div></>;
}
