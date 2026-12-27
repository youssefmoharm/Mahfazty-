import 'server-only';
import { cache } from 'react';
import { calculate, rateOf } from '@/lib/ledger';
import { formatter, type View } from '@/lib/format';
import { today } from '@/lib/i18n';
import { requirePerson } from './auth';
import { asPerson } from './db';
import { loadMarket, loadPlans, loadPortfolio, loadSnapshots } from './records';

/** Everything the screens need about the signed-in person, read and worked out once per request. */
export const openBook = cache(async () => {
  const person = await requirePerson(), { lang, base, hide } = person.profile;
  const { portfolio, market, snapshots, plans } = await asPerson(person.id, async q => ({ portfolio: await loadPortfolio(q, person.id), market: await loadMarket(q), snapshots: await loadSnapshots(q, person.id), plans: await loadPlans(q, person.id) }));
  const rate = rateOf(base, market);
  // Without a stored rate, amounts stay in pounds instead of using a guess.
  const view: View = rate ? { lang, base, rate: rate.toFixed(), hide } : { lang, base: 'EGP', rate: '1', hide };
  return { person, portfolio, market, snapshots, plans, totals: calculate(portfolio, market), view, f: formatter(view), noRate: !rate, today: today() };
});
export type Book = Awaited<ReturnType<typeof openBook>>;
