import 'server-only';
import { D, snapshot } from '@/lib/ledger';
import { cairoDay, shiftDay, today } from '@/lib/i18n';
import { CURRENCIES, FIRST_DAY, type MarketSymbol } from '@/lib/types';
import { pricesOf } from './day-prices';
import { asJob } from './db';
import { loadMarket, loadPortfolio } from './records';

const OUNCE = '31.1034768';
export interface Quote { symbol: MarketSymbol; price: string; source: string; observedAt: Date }

async function get(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'price-updater/1.0', ...headers }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}
const positive = (x: unknown, what: string) => {
  if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) throw new Error(`${what} is missing or not a price`);
  return new D(x);
};
const moment = (x: string | number) => {
  const d = new Date(x);
  if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 36e5) throw new Error('A provider sent an impossible time');
  return d;
};

/** Pounds per unit of each currency, from ExchangeRate-API's open daily rates. */
export function readRates(body: unknown): { quotes: Quote[]; usd: D; at: Date } {
  const b = body as { result?: string; rates?: Record<string, number>; time_last_update_unix?: number };
  if (b.result !== 'success' || !b.rates || !b.time_last_update_unix) throw new Error('ExchangeRate-API sent no rates');
  const usd = positive(b.rates.EGP, 'The pound rate'), at = moment(b.time_last_update_unix * 1000);
  const quotes = CURRENCIES.filter(c => c !== 'EGP').map(c => ({ symbol: c, price: usd.div(positive(c === 'USD' ? 1 : b.rates![c], c)).toFixed(6), source: 'ExchangeRate-API', observedAt: at }));
  return { quotes, usd, at };
}
/** The same from exchangerate.fun, which publishes every hour. */
export function readHourly(body: unknown): { quotes: Quote[]; usd: D; at: Date } {
  const b = body as { base?: string; timestamp?: number; rates?: Record<string, number> };
  if (b.base !== 'USD' || !b.rates || !b.timestamp) throw new Error('exchangerate.fun sent no rates');
  const usd = positive(b.rates.EGP, 'The hourly pound rate'), at = moment(b.timestamp * 1000);
  const quotes = CURRENCIES.filter(c => c !== 'EGP').map(c => ({ symbol: c, price: usd.div(positive(c === 'USD' ? 1 : b.rates![c], c)).toFixed(6), source: 'exchangerate.fun', observedAt: at }));
  return { quotes, usd, at };
}
/** Hourly rates are kept only where they agree with the daily ones to within 5%. Two sources rarely go wrong together. */
export const agreeing = (hourly: Quote[], daily: Quote[]) => hourly.filter(h => { const d = daily.find(x => x.symbol === h.symbol); return d && new D(h.price).div(d.price).minus(1).abs().lt(0.05); });

/** Pounds per gram of pure metal, from a world price in dollars per troy ounce. */
export function readMetal(symbol: 'gold' | 'silver', body: unknown, usd: D): Quote {
  const b = body as { price?: number; currency?: string; unit?: string; timestamp?: string };
  if ((b.currency && b.currency !== 'USD') || (b.unit && b.unit !== 'toz') || !b.timestamp) throw new Error(`MetalCharts sent ${symbol} in an unexpected form`);
  return { symbol, price: positive(b.price, symbol).div(OUNCE).times(usd).toFixed(6), source: 'MetalCharts', observedAt: moment(b.timestamp) };
}

/** Fetches what it can. One provider failing never stops the others, and nothing is made up for the one that failed. */
export async function refreshPrices(): Promise<{ saved: string[]; failed: string[] }> {
  const failed: string[] = [], note = (e: unknown) => { failed.push(e instanceof Error ? e.message : String(e)); };
  let quotes: Quote[] = [], usd: D | null = null;
  try { const r = readRates(await get('https://open.er-api.com/v6/latest/USD')); quotes = r.quotes; usd = r.usd; } catch (e) { note(e); }
  try {
    const r = readHourly(await get('https://api.exchangerate.fun/latest?base=USD')), good = agreeing(r.quotes, quotes);
    if (good.length < r.quotes.length) failed.push('The hourly rates could not be confirmed by the daily ones');
    quotes = [...quotes, ...good]; if (good.some(x => x.symbol === 'USD')) usd = r.usd;
  } catch (e) { note(e); }
  usd ??= await asJob(loadMarket).then(m => (m.USD ? new D(m.USD.price) : null)).catch(() => null);
  if (usd) {
    try { quotes.push(readMetal('gold', await get('https://api.metalcharts.org/v1/gold'), usd)); } catch (e) { note(e); }
    const key = process.env.METALCHARTS_API_KEY;
    // Live silver needs a free MetalCharts key. Without one, its price comes once a day with the day's prices.
    if (key) try {
      const b = await get('https://api.metalcharts.org/v1/prices', { authorization: `Bearer ${key}` }) as { data?: { XAG?: object }; timestamp?: string };
      quotes.push(readMetal('silver', { timestamp: b.timestamp, ...b.data?.XAG }, usd));
    } catch (e) { note(e); }
    else try {
      const date = new Date().toISOString().slice(0, 10), day = await pricesOf(date);
      if (day?.source === 'currency-api' && day.prices.silver) quotes.push({ symbol: 'silver', price: day.prices.silver, source: day.source, observedAt: new Date(`${date}T00:00:00Z`) });
    } catch (e) { note(e); }
  }
  const saved = await asJob(async q => {
    const last = await loadMarket(q), out: string[] = [];
    for (const x of quotes) {
      const was = last[x.symbol];
      // A price three times higher or lower than the last one is far likelier to be a provider's mistake than the market.
      if (was && (new D(x.price).gt(new D(was.price).times(3)) || new D(x.price).lt(new D(was.price).div(3)))) { failed.push(`${x.symbol} moved too far to be believed`); continue; }
      await q('insert into app.market_prices (symbol, price, source, observed_at) values ($1, $2, $3, $4) on conflict do nothing', [x.symbol, x.price, x.source, x.observedAt]);
      out.push(x.symbol);
    }
    return out;
  });
  if (failed.length) console.warn('Some prices were not refreshed:', failed.join('; '));
  return { saved, failed };
}

let lastTry = 0;
/** Keeps prices current while someone is using the app, on top of the hourly job. */
export async function refreshIfOld() {
  if (Date.now() - lastTry < 5 * 60_000) return;
  lastTry = Date.now();
  try {
    const { rows } = await asJob(q => q<{ fresh: boolean }>("select coalesce(max(received_at) > now() - interval '20 minutes', false) as fresh from app.market_prices where symbol = 'gold'"));
    if (!rows[0]?.fresh) await refreshPrices();
  } catch (e) { console.error('Refreshing prices failed', e instanceof Error ? e.message : e); }
}

/**
 * Fetches real past prices for the charts, newest day first: back to the earliest purchase anyone recorded, and a year at least.
 * A day nobody published is tried a few times and then left empty.
 */
export async function fillDays(limit = 60): Promise<{ filled: number; missing: number }> {
  const now = today(), { rows } = await asJob(q => q<{ d: string }>(`select d::date as d from generate_series(
      greatest($1::date, least($2::date, (select min(acquired_on) from app.assets), (select min(occurred_on) from app.transactions where deleted_at is null))), $3::date, interval '1 day') d
    where not exists (select from app.day_prices p where p.on_date = d::date) and not exists (select from app.day_gaps g where g.on_date = d::date and (g.tries >= 12 or g.tried_at > now() - interval '5 hours'))
    order by d desc limit $4`, [FIRST_DAY, shiftDay(now, -366), shiftDay(now, -1), limit]));
  let filled = 0;
  const queue = rows.map(r => r.d), missed: string[] = [], down = () => !filled && missed.length >= 6;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let d = queue.shift(); d && !down(); d = queue.shift()) await pricesOf(d) ? filled++ : missed.push(d);
  }));
  // Nothing answered at all: the source is down, which says nothing about these days.
  if (!down()) for (const d of missed) await asJob(q => q('insert into app.day_gaps (on_date) values ($1) on conflict (on_date) do update set tries = app.day_gaps.tries + 1, tried_at = now()', [d]));
  const missing = missed.length;
  return { filled, missing };
}

/** Stores today's totals for everyone who has records. A day that already has a snapshot keeps it. */
export async function takeSnapshots(now = new Date()): Promise<{ date: string; saved: number; failed: number }> {
  const date = cairoDay(now), market = await asJob(loadMarket);
  const people = await asJob(q => q<{ user_id: string }>(`select p.user_id from app.profiles p where exists (select from app.transactions t where t.user_id = p.user_id and t.deleted_at is null)
    and not exists (select from app.snapshots s where s.user_id = p.user_id and s.on_date = $1)`, [date]));
  let saved = 0, failed = 0;
  for (const { user_id } of people.rows) {
    try {
      await asJob(async q => {
        const s = snapshot(await loadPortfolio(q, user_id), market, date);
        await q(`insert into app.snapshots (user_id, on_date, net_worth, total_assets, total_liabilities, contributed, categories, prices, missing) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict do nothing`,
          [user_id, date, s.netWorth, s.totalAssets, s.totalLiabilities, s.contributed, JSON.stringify(s.categories), JSON.stringify(s.prices), JSON.stringify(s.missing)]);
      });
      saved++;
    } catch (e) { failed++; console.error('A snapshot failed', e instanceof Error ? e.message : e); }
  }
  return { date, saved, failed };
}
