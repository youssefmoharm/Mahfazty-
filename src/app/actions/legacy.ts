'use server';
import { isId } from '@/lib/entry';
import { change, refuse, type Result } from '@/server/change';
import { reload } from '@/server/form';
import { saveLegacy as keepLegacy } from '@/server/store/legacy';

/** Keeps where the papers are and who to contact. Only assets and debts of this person are kept. */
export async function saveLegacy(people: unknown, notes: unknown, papers: unknown): Promise<Result> {
  return change(async ({ q, userId, lang, portfolio }) => {
    if (typeof people !== 'string' || typeof notes !== 'string' || !papers || typeof papers !== 'object') return reload(lang);
    if (people.length > 1000 || notes.length > 3000) return refuse(lang, 'الكلام أطول من المسموح.', 'The text is longer than allowed.');
    const mine = new Set([...portfolio.assets, ...portfolio.liabilities].map(x => x.id)), kept = Object.fromEntries(Object.entries(papers).filter((e): e is [string, string] => isId(e[0]) && mine.has(e[0]) && typeof e[1] === 'string' && !!e[1].trim()).map(([k, v]) => [k, v.trim().slice(0, 200)]));
    await keepLegacy(q, userId, { people: people.trim(), notes: notes.trim(), papers: kept });
    return { ok: true, id: userId };
  });
}
