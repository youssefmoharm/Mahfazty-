// The tools this device opens most. The counts stay in the browser and are never sent.
import { SECTIONS, type Place } from './places';

export const KEPT = 'mahfazty-often', SHOWN = 6;
/** Shown until someone has opened enough tools of their own. */
const FIRST = ['/markets', '/analytics', '/calendar', '/goals', '/zakat', '/quick'];
const ALL = SECTIONS.flatMap(s => s.places);

export function readCounts(kept: string | null): Record<string, number> {
  try { const x: unknown = JSON.parse(kept ?? '{}'); return x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([k, n]) => ALL.some(p => p.href === k) && Number.isFinite(n) && (n as number) > 0)) as Record<string, number> : {}; } catch { return {}; }
}
/** One more visit. Only a tool's own page counts, not what is inside it. */
export const counted = (counts: Record<string, number>, path: string) => (ALL.some(p => p.href === path) ? { ...counts, [path]: (counts[path] ?? 0) + 1 } : null);
/** The most opened first, filled up with the usual ones. A single visit does not move anything. */
export function most(counts: Record<string, number>): Place[] {
  const own = ALL.filter(p => (counts[p.href] ?? 0) > 1).sort((a, b) => counts[b.href]! - counts[a.href]!), rest = FIRST.map(h => ALL.find(p => p.href === h)!).filter(p => !own.includes(p));
  return [...own, ...rest].slice(0, SHOWN);
}
