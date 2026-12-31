import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PlanForm } from '@/components/plans';
import { KINDS, STARTERS, season } from '@/lib/plans';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['خطة جديدة', 'New plan']);
export default async function NewPlan({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const asked = (await searchParams).kind, kind = KINDS.find(k => k === asked); if (!kind) redirect('/plans');
  const { view, today, f: { t } } = await openBook(), s = kind === 'season' ? season(today) : null, name = t(STARTERS[kind].name);
  return <><Link className="back" href="/plans">{t(['الخطط', 'Plans'])}</Link><h1 className="mb">{name}</h1><section className="card"><PlanForm lang={view.lang} today={today} kind={kind} name={s ? `${name} ${s.year}` : name} dueOn={s?.ramadan ?? ''} /></section></>;
}
