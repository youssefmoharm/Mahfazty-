import Link from 'next/link';
import { GoalForm } from '@/components/goal-form';
import { D } from '@/lib/ledger';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadCheckup } from '@/server/store/checkup';
import { titled } from '@/server/title';

export const generateMetadata = titled(['هدف جديد', 'New goal']);
export default async function NewGoal({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams, { person, totals, view, today, f } = await openBook(), { t } = f, text = (k: string) => (typeof q[k] === 'string' ? q[k] : '');
  // The check-up and the purchase planner fill in what they know. The person still chooses and saves.
  const c = text('for') === 'emergency' ? await asPerson(person.id, x => loadCheckup(x, person.id)) : null, held = totals.holdings.filter(h => h.position.quantity.gt(0));
  const start = c?.monthly ? { name: t(['صندوق الطوارئ', 'Emergency fund']), target: new D(c.monthly).times(c.months).toFixed(), assets: held.filter(h => h.asset.category === 'cash').map(h => h.asset.id) } : { name: text('name').slice(0, 60), target: /^\d{1,12}(\.\d{1,2})?$/.test(text('target')) ? text('target') : '', assets: [] };
  return <><Link className="back" href="/goals">{t(['الأهداف', 'Goals'])}</Link><h1 className="mb">{t(['هدف جديد', 'New goal'])}</h1><GoalForm lang={view.lang} today={today} start={start} assets={held.map(h => ({ id: h.asset.id, name: h.asset.name, value: h.value ? f.whole(h.value) : '—' }))} /></>;
}
