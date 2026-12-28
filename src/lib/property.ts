// What a property earned and cost, from the recorded rent and expenses. No database or screen code here.
import { shiftDay } from './i18n';
import { D, type Valued } from './ledger';
import { rentState, type Lease, type RentState } from './schedule';
import type { Portfolio } from './types';

export interface PropertyState {
  /** The past twelve months, in pounds. */
  rent: D; costs: D; net: D;
  /** Whether a whole year of rent is on record, so the yearly return is what really happened. */
  whole: boolean;
  /** Percent a year: net rent against today's value, and against what was paid. */
  onValue: D | null; onCost: D | null;
  /** The coming year by the lease, less the costs of the past year, against today's value. An estimate. */
  ahead: D | null; lease: RentState | null;
}
export function propertyState(h: Valued, p: Portfolio, lease: Lease | undefined, today: string): PropertyState {
  const from = shiftDay(today, -365), all = p.transactions.filter(x => !x.deletedAt && x.assetId === h.asset.id), year = all.filter(x => x.date > from && x.date <= today), rents = all.filter(x => x.type === 'dividend').map(x => x.date).sort();
  const pounds = (x: { amount: string | null; rate: string }) => new D(x.amount ?? 0).times(x.rate), sum = (type: string) => year.filter(x => x.type === type).reduce((s, x) => s.plus(pounds(x)), new D(0));
  const rent = sum('dividend'), costs = sum('fee'), net = rent.minus(costs), state = lease ? rentState(lease, p, today) : null, share = (n: D, of: D | null) => (of?.gt(0) ? n.div(of).times(100) : null);
  return { rent, costs, net, whole: !!rents[0] && rents[0] <= shiftDay(from, 31), onValue: share(net, h.value), onCost: share(net, h.position.cost), ahead: state?.year.gt(0) ? share(state.year.minus(costs), h.value) : null, lease: state };
}
