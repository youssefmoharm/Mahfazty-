import 'server-only';
import { D } from '@/lib/ledger';
import { asJob } from '../db';
import { addQuote, isFresh, loadMarket, type Quote } from '../store/market';
import { agreeing } from './readers';
import { METALS, dailyRates, hourlyRates } from './sources';

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Fetches what it can. One provider failing never stops the others, and nothing is made up for the one that failed. */
export async function refreshPrices(): Promise<{ saved: string[]; failed: string[] }> {
  const failed: string[] = [], { quotes, usd } = await currencies(failed);
  if (usd) for (const source of METALS) try { const x = await source(usd); if (x) quotes.push(x); } catch (e) { failed.push(reason(e)); }
  const saved = await keepBelievable(quotes, failed);
  if (failed.length) console.warn('Some prices were not refreshed:', failed.join('; '));
  return { saved, failed };
}

/** Currency rates, and the best dollar rate there is: this hour's, today's, or the last one stored. */
async function currencies(failed: string[]): Promise<{ quotes: Quote[]; usd: D | null }> {
  let quotes: Quote[] = [], usd: D | null = null;
  try { ({ quotes, usd } = await dailyRates()); } catch (e) { failed.push(reason(e)); }
  try {
    const r = await hourlyRates(), good = agreeing(r.quotes, quotes);
    if (good.length < r.quotes.length) failed.push('The hourly rates could not be confirmed by the daily ones');
    quotes = [...quotes, ...good]; if (good.some(x => x.symbol === 'USD')) usd = r.usd;
  } catch (e) { failed.push(reason(e)); }
  return { quotes, usd: usd ?? await asJob(loadMarket).then(m => (m.USD ? new D(m.USD.price) : null)).catch(() => null) };
}

const keepBelievable = (quotes: Quote[], failed: string[]) => asJob(async q => {
  const last = await loadMarket(q), saved: string[] = [];
  for (const x of quotes) {
    const was = last[x.symbol];
    // A price three times higher or lower than the last one is far likelier to be a provider's mistake than the market.
    if (was && (new D(x.price).gt(new D(was.price).times(3)) || new D(x.price).lt(new D(was.price).div(3)))) { failed.push(`${x.symbol} moved too far to be believed`); continue; }
    await addQuote(q, x);
    saved.push(x.symbol);
  }
  return saved;
});

let lastTry = 0;
/** Keeps prices current while someone is using the app, on top of the hourly job. */
export async function refreshIfOld() {
  if (Date.now() - lastTry < 5 * 60_000) return;
  lastTry = Date.now();
  try { if (!(await asJob(isFresh))) await refreshPrices(); } catch (e) { console.error('Refreshing prices failed', e instanceof Error ? e.message : e); }
}
