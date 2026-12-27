import 'server-only';
import { cache } from 'react';
import { alertsOf } from '@/lib/alerts';
import { planAlerts } from '@/lib/savings';
import { openBook } from './book';

export const openAlerts = cache(async () => {
  const { totals, market, today, portfolio, plans } = await openBook();
  return [...planAlerts(plans, portfolio, today), ...alertsOf(totals, market, today, portfolio.liabilities.filter(l => totals.ledger.debts.get(l.id)!.balance.gt(0)).map(l => l.currency))];
});
