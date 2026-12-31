import 'server-only';
import { answer, type Answer, type Ask } from '@/lib/assistant';
import { monthText } from '@/lib/i18n';
import { cpiOf, realReturns } from '@/lib/inflation';
import { openAlerts } from './alerts';
import { openBook } from './book';
import { asPerson } from './db';
import { openHistory } from './history';
import { loadInflation } from './inflation';
import { loadGoals } from './store/goals';
import { loadZakat } from './store/zakat';

/** Works out each answer from the signed-in person's records. */
export async function answerAll(asks: Ask[]): Promise<Answer[]> {
  const { person, portfolio, totals, market, snapshots, plans, today, view, f } = await openBook();
  const [alerts, more, cpi] = await Promise.all([openAlerts(), asPerson(person.id, async q => ({ goals: await loadGoals(q, person.id), rules: await loadZakat(q, person.id) })), asks.some(a => a.topic === 'inflation') ? asPerson(person.id, loadInflation).then(cpiOf) : null]);
  const real = cpi ? { r: realReturns(portfolio, totals, cpi, (await openHistory()).days, market, today), until: cpi.monthly ? monthText(cpi.last.slice(0, 7), view.lang) : cpi.last.slice(0, 4) } : null;
  return asks.map(a => answer(a, { portfolio, totals, market, snapshots, plans, alerts, ...more, real, today, lang: view.lang, f }));
}
