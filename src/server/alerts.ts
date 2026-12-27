import 'server-only';
import { cache } from 'react';
import { alertsOf } from '@/lib/alerts';
import { reportAlert } from '@/lib/report';
import { planAlerts } from '@/lib/savings';
import { reachedAlerts } from '@/lib/price-alerts';
import { shiftDay } from '@/lib/i18n';
import { scheduleAlerts } from '@/lib/schedule';
import { openSchedule } from './schedule';
import { asPerson } from './db';
import { loadPriceAlerts } from './price-alerts';

export const openAlerts = cache(async () => {
  const { totals, market, today, portfolio, plans, snapshots, person, until } = await openSchedule();
  const waiting = await asPerson(person.id, q => loadPriceAlerts(q, person.id));
  return [...reachedAlerts(waiting), ...reportAlert(snapshots, today), ...planAlerts(plans, portfolio, today), ...scheduleAlerts(until(shiftDay(today, 3)), today), ...alertsOf(totals, market, today, portfolio.liabilities.filter(l => totals.ledger.debts.get(l.id)!.balance.gt(0)).map(l => l.currency))];
});
