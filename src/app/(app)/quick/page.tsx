import type { Metadata } from 'next';
import Link from 'next/link';
import { QuickEntry } from '@/components/quick';
import { openBook } from '@/server/book';
import { openQuick } from '@/server/quick';

export const metadata: Metadata = { title: 'إدخال سريع' };
export default async function Quick() {
  const { person, portfolio, market, view, today, totals, f: { t } } = await openBook(), counts = Object.fromEntries(portfolio.assets.map(a => [a.id, totals.ledger.positions.get(a.id)!.count]));
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['إدخال سريع', 'Fast entry'])}</h1><p className="s mb">{t(['اكتب أو قول اللي حصل في جملة، والبيانات هتتملى لوحدها. راجعها واحفظ.', 'Type or say what happened in one sentence, and the form fills itself in. Check it and save.'])}</p>
    <QuickEntry {...{ portfolio, market, view, today, counts }} {...await openQuick(person.id)} /></>;
}
