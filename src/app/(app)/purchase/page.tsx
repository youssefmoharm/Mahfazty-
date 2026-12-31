import type { Metadata } from 'next';
import Link from 'next/link';
import { BigPurchase } from '@/components/big-purchase';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadCheckup } from '@/server/store/checkup';

export const metadata: Metadata = { title: 'كاش ولا قسط؟' };
export default async function Purchase() {
  const { person, totals, view, today, f: { t } } = await openBook(), { monthly } = await asPerson(person.id, q => loadCheckup(q, person.id));
  return <><h1>{t(['كاش ولا قسط؟', 'Cash or installments?'])}</h1><p className="s mb">{t(['قبل العربية أو الشقة: التقسيط هيكلّفك كام زيادة، وهيفضل معاك كام.', 'Before a car or an apartment: what installments add, and how much cash you keep.'])}</p>
    <BigPurchase view={view} today={today} cash={(totals.byCategory.get('cash') ?? 0).toString()} monthly={monthly} /></>;
}
