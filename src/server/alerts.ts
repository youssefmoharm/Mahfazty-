import 'server-only';
import { cache } from 'react';
import { alertsOf } from '@/lib/alerts';
import { mixAlert } from '@/lib/checkup';
import { reportAlert } from '@/lib/report';
import { planAlerts } from '@/lib/savings';
import { reachedAlerts } from '@/lib/price-alerts';
import { shiftDay } from '@/lib/i18n';
import { AHEAD, scheduleAlerts } from '@/lib/schedule';
import { openSchedule } from './schedule';
import { asPerson } from './db';
import { loadPriceAlerts } from './store/price-alerts';
import { loadCheckup } from './store/checkup';

export const openAlerts = cache(async () => {
  const { totals, market, today, portfolio, plans, snapshots, person, until } = await openSchedule();
  const [waiting, checkup] = await asPerson(person.id, async q => [await loadPriceAlerts(q, person.id), await loadCheckup(q, person.id)] as const);
  return [...reachedAlerts(waiting), ...reportAlert(snapshots, today), ...planAlerts(plans, portfolio, today), ...scheduleAlerts(until(shiftDay(today, AHEAD)), today), ...alertsOf(totals, market, today, portfolio.liabilities.filter(l => totals.ledger.debts.get(l.id)!.balance.gt(0)).map(l => l.currency)), ...mixAlert(checkup, totals)];
});
