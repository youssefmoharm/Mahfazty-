import 'server-only';
import type { DayPrices, Market, MarketSymbol } from '@/lib/types';
import type { Query } from '../db';

/** Prices are public, and kept apart from anyone's records. */
export interface Quote { symbol: MarketSymbol; price: string; source: string; observedAt: Date }

/** The newest stored price of each symbol. */
export async function loadMarket(q: Query): Promise<Market> {
  const { rows } = await q<{ symbol: MarketSymbol; price: string; source: string; observed_at: Date }>('select distinct on (symbol) symbol, price, source, observed_at from app.market_prices order by symbol, observed_at desc, id desc');
  return Object.fromEntries(rows.map(r => [r.symbol, { price: r.price, source: r.source, observedAt: r.observed_at.toISOString() }]));
}
export const addQuote = (q: Query, x: Quote) => q('insert into app.market_prices (symbol, price, source, observed_at) values ($1, $2, $3, $4) on conflict do nothing', [x.symbol, x.price, x.source, x.observedAt]);
/** Whether a gold price arrived in the last 20 minutes. */
export const isFresh = async (q: Query) => !!(await q<{ fresh: boolean }>("select coalesce(max(received_at) > now() - interval '20 minutes', false) as fresh from app.market_prices where symbol = 'gold'")).rows[0]?.fresh;

/** Every stored past day, oldest first, for the charts. */
export async function loadDays(q: Query, from: string): Promise<Map<string, DayPrices['prices']>> {
  const { rows } = await q<{ on_date: string; prices: DayPrices['prices'] }>('select on_date, jsonb_object_agg(symbol, price::text) as prices from app.day_prices where on_date >= $1 group by on_date order by on_date', [from]);
  return new Map(rows.map(r => [r.on_date, r.prices]));
}
/** The latest price the same source gave at least a day before the newest one, so a change is the market's and not a difference between sources. */
export async function loadBefore(q: Query): Promise<Partial<Record<MarketSymbol, { price: string; observedAt: string }>>> {
  const { rows } = await q<{ symbol: MarketSymbol; price: string; observed_at: Date }>(`with last as (select distinct on (symbol) symbol, source, observed_at from app.market_prices order by symbol, observed_at desc, id desc)
    select distinct on (p.symbol) p.symbol, p.price, p.observed_at from app.market_prices p join last l on l.symbol = p.symbol and l.source = p.source
    where p.observed_at <= l.observed_at - interval '20 hours' and p.observed_at > l.observed_at - interval '4 days' order by p.symbol, p.observed_at desc`);
  return Object.fromEntries(rows.map(r => [r.symbol, { price: r.price, observedAt: r.observed_at.toISOString() }]));
}

/** One stored past day, or null when it was never found. */
export async function loadDay(q: Query, date: string): Promise<DayPrices | null> {
  const { rows } = await q<{ symbol: MarketSymbol; price: string; source: string }>('select symbol, price, source from app.day_prices where on_date = $1', [date]);
  return rows.length ? { date, source: rows[0]!.source, prices: Object.fromEntries(rows.map(r => [r.symbol, r.price])) } : null;
}
export async function addDay(q: Query, day: DayPrices) {
  for (const [symbol, price] of Object.entries(day.prices)) await q('insert into app.day_prices (on_date, symbol, price, source) values ($1, $2, $3, $4) on conflict do nothing', [day.date, symbol, price, day.source]);
}
/** Days with no stored price, newest first: back to the earliest purchase anyone recorded, and to `atLeast` whatever they recorded. */
export const missingDays = async (q: Query, x: { first: string; atLeast: string; last: string; limit: number }): Promise<string[]> => (await q<{ d: string }>(`select d::date as d from generate_series(
      greatest($1::date, least($2::date, (select min(acquired_on) from app.assets), (select min(occurred_on) from app.transactions where deleted_at is null))), $3::date, interval '1 day') d
    where not exists (select from app.day_prices p where p.on_date = d::date) and not exists (select from app.day_gaps g where g.on_date = d::date and (g.tries >= 12 or g.tried_at > now() - interval '5 hours'))
    order by d desc limit $4`, [x.first, x.atLeast, x.last, x.limit])).rows.map(r => r.d);
/** Remembers that nobody had a price for this day, so it is not asked for again too soon. */
export const noteGap = (q: Query, date: string) => q('insert into app.day_gaps (on_date) values ($1) on conflict (on_date) do update set tries = app.day_gaps.tries + 1, tried_at = now()', [date]);
