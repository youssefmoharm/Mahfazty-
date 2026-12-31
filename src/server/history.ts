import 'server-only';
import { cache } from 'react';
import { history } from '@/lib/history';
import { openBook } from './book';
import { asJob } from './db';
import { loadDays } from './store/market';

/** What the signed-in person's holdings were worth day by day. Past prices are public, so they are read apart from anyone's records. */
export const openHistory = cache(async () => {
  const { portfolio, market, today } = await openBook();
  const first = portfolio.transactions.reduce((m, x) => { const on = x.type === 'open' ? portfolio.assets.find(a => a.id === x.assetId)?.acquiredOn : null; const d = on && on < x.date ? on : x.date; return x.deletedAt || d > m ? m : d; }, today);
  const days = await asJob(q => loadDays(q, first));
  return { ...history(portfolio, days, market, today), days };
});
