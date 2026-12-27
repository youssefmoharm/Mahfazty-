import 'server-only';
import { D } from '@/lib/ledger';
import type { CpiPoint } from '@/lib/inflation';
import { asJob, type Query } from './db';

/** Yearly averages of Egypt's consumer prices. The World Bank asks for no key and allows reuse with its name shown. */
export function readWorldBank(body: unknown): CpiPoint[] {
  const rows = Array.isArray(body) && Array.isArray(body[1]) ? body[1] as { date?: string; value?: number | null; countryiso3code?: string }[] : [];
  return rows.filter(r => r.countryiso3code === 'EGY' && /^\d{4}$/.test(r.date ?? '') && typeof r.value === 'number' && r.value > 0).map(r => ({ source: 'World Bank', month: `${r.date}-07-01`, value: new D(r.value!).toFixed(6) }));
}
type Sdmx = { data?: { dataSets?: { series?: Record<string, { observations?: Record<string, [string | null, ...unknown[]]> }> }[]; structures?: { dimensions?: { observation?: { values?: { value?: string }[] }[] } }[] } };
/** Monthly figures, which the IMF receives from Egypt's statistics agency. Needs no key; its terms ask for its name to be shown. */
export function readImf(body: unknown): CpiPoint[] {
  const d = (body as Sdmx | null)?.data, series = Object.values(d?.dataSets?.[0]?.series ?? {}), months = d?.structures?.[0]?.dimensions?.observation?.[0]?.values ?? [];
  if (series.length !== 1) return [];
  return Object.entries(series[0]!.observations ?? {}).flatMap(([i, [v]]): CpiPoint[] => { const m = /^(\d{4})-M(\d\d)$/.exec(months[Number(i)]?.value ?? ''); return m && Number(v) > 0 ? [{ source: 'IMF', month: `${m[1]}-${m[2]}-01`, value: new D(v!).toFixed(6) }] : []; });
}
const get = async (url: string) => { const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'price-updater/1.0' }, cache: 'no-store', signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`); return r.json() as Promise<unknown>; };
const SOURCES: [CpiPoint['source'], string, (b: unknown) => CpiPoint[]][] = [
  ['IMF', 'https://api.imf.org/external/sdmx/3.0/data/dataflow/IMF.STA/CPI/+/EGY.CPI._T.IX.M', readImf],
  ['World Bank', 'https://api.worldbank.org/v2/country/EGY/indicator/FP.CPI.TOTL?format=json&per_page=40', readWorldBank],
];
/** Looks for new figures once a day. A revised figure replaces the old one. */
export async function refreshInflation(): Promise<{ saved: number; failed: string[] }> {
  let saved = 0; const failed: string[] = [];
  for (const [name, url, read] of SOURCES) try {
    const points = read(await get(url)); if (!points.length) throw new Error(`${name} sent no figures for Egypt`);
    saved += (await asJob(q => q(`insert into app.inflation (source, month, value) select * from unnest($1::text[], $2::date[], $3::numeric[]) on conflict (source, month) do update set value = excluded.value, fetched_at = now()`, [points.map(p => p.source), points.map(p => p.month), points.map(p => p.value)]))).rowCount ?? 0;
  } catch (e) { failed.push(e instanceof Error ? e.message : String(e)); }
  if (failed.length) console.warn('Inflation was not refreshed:', failed.join('; '));
  return { saved, failed };
}
export const loadInflation = async (q: Query): Promise<CpiPoint[]> => (await q('select source, month, value from app.inflation order by month')).rows.map(r => ({ source: r.source, month: r.month, value: r.value }));
