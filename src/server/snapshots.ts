import 'server-only';
import { snapshot } from '@/lib/ledger';
import { cairoDay } from '@/lib/i18n';
import { asJob } from './db';
import { loadMarket } from './store/market';
import { loadPortfolio } from './store/portfolio';
import { addSnapshot, peopleWithout } from './store/snapshots';

/** Stores today's totals for everyone who has records. A day that already has a snapshot keeps it. */
export async function takeSnapshots(now = new Date()): Promise<{ date: string; saved: number; failed: number }> {
  const date = cairoDay(now), market = await asJob(loadMarket);
  let saved = 0, failed = 0;
  for (const id of await asJob(q => peopleWithout(q, date))) {
    try { await asJob(async q => addSnapshot(q, id, snapshot(await loadPortfolio(q, id), market, date))); saved++; }
    catch (e) { failed++; console.error('A snapshot failed', e instanceof Error ? e.message : e); }
  }
  return { date, saved, failed };
}
