import Link from 'next/link';
import { GoalForm } from '@/components/goal-form';
import { openBook } from '@/server/book';

export default async function NewGoal() {
  const { totals, view, today, f } = await openBook(), { t } = f;
  return <><Link className="back" href="/goals">{t(['الأهداف', 'Goals'])}</Link><h1 className="mb">{t(['هدف جديد', 'New goal'])}</h1><GoalForm lang={view.lang} today={today} assets={totals.holdings.filter(h => h.position.quantity.gt(0)).map(h => ({ id: h.asset.id, name: h.asset.name, value: h.value ? f.whole(h.value) : '—' }))} /></>;
}
