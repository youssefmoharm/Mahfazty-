import 'server-only';
import { cache } from 'react';
import { D } from '@/lib/ledger';
import { events } from '@/lib/schedule';
import { openBook } from './book';
import { asPerson } from './db';
import { loadSchedule } from './store/schedule';

/** What the signed-in person owes and is owed over time. */
export const openSchedule = cache(async () => {
  const book = await openBook(), { person, plans, portfolio, totals, today } = book, schedule = await asPerson(person.id, q => loadSchedule(q, person.id)), balance = (id: string) => totals.ledger.debts.get(id)?.balance ?? new D(0);
  return { ...book, schedule, balance, until: (day: string) => events(schedule, plans, portfolio, balance, today, day) };
});
