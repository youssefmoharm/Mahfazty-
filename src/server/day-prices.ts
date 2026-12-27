import 'server-only';
import { CURRENCIES, FIRST_DAY, type DayPrices, type MarketSymbol } from '@/lib/types';
import { D } from '@/lib/ledger';
import { today } from '@/lib/i18n';
import { asJob } from './db';
import { loadMarket } from './records';

const OUNCE = '31.1034768', SOURCE = 'currency-api';

/** Pounds per gram of pure metal and per unit of each currency, from a day's rates against an ounce of gold. */
export function readDay(body: unknown, date: string): DayPrices['prices'] {
  const b = body as { date?: string; xau?: Record<string, number> };
  if (b.date !== date || !b.xau) throw new Error(`currency-api sent another day than ${date}`);
  const rate = (k: string) => {
    const x = b.xau![k];
    if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) throw new Error(`currency-api has no ${k} on ${date}`);
    return new D(x);
  };
  const pounds = rate('egp'), out: DayPrices['prices'] = { gold: pounds.div(OUNCE).toFixed(6), silver: pounds.div(rate('xag')).div(OUNCE).toFixed(6) };
  for (const c of CURRENCIES) if (c !== 'EGP') out[c] = pounds.div(rate(c.toLowerCase())).toFixed(6);
  return out;
}

/** What gold, silver and currencies cost on a past day, or null when nothing trustworthy says. A nearby day is never used instead. */
export async function pricesOf(date: string): Promise<DayPrices | null> {
  const now = today();
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || date < FIRST_DAY || date > now) return null;
  const { rows } = await asJob(q => q<{ symbol: MarketSymbol; price: string; source: string }>('select symbol, price, source from app.day_prices where on_date = $1', [date]));
  if (rows.length) return { date, source: rows[0]!.source, prices: Object.fromEntries(rows.map(r => [r.symbol, r.price])) };
  for (const url of [`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/xau.min.json`, `https://${date}.currency-api.pages.dev/v1/currencies/xau.min.json`]) {
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
      if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
      const prices = readDay(await r.json(), date);
      await asJob(async q => { for (const [symbol, price] of Object.entries(prices)) await q('insert into app.day_prices (on_date, symbol, price, source) values ($1, $2, $3, $4) on conflict do nothing', [date, symbol, price, SOURCE]); });
      return { date, source: SOURCE, prices };
    } catch (e) { console.warn('A past price was not found:', e instanceof Error ? e.message : e); }
  }
  if (date !== now) return null;
  // Today may not be published yet, and the live prices already cover it.
  const market = await asJob(loadMarket);
  return market.gold ? { date, source: market.gold.source, prices: Object.fromEntries(Object.entries(market).map(([k, m]) => [k, m.price])) } : null;
}
