import 'server-only';
import type { Query } from '../db';

export interface Legacy { people: string; notes: string; /** Where the papers of each asset or debt are, by its id. */ papers: Record<string, string>; updatedAt: string | null }
export async function loadLegacy(q: Query, userId: string): Promise<Legacy> {
  const r = (await q('select people, notes, papers, updated_at from app.legacy where user_id = $1', [userId])).rows[0];
  return { people: r?.people ?? '', notes: r?.notes ?? '', papers: r?.papers ?? {}, updatedAt: r ? r.updated_at.toISOString() : null };
}
export const saveLegacy = (q: Query, userId: string, x: Omit<Legacy, 'updatedAt'>) => q('insert into app.legacy (user_id, people, notes, papers) values ($1, $2, $3, $4) on conflict (user_id) do update set people = excluded.people, notes = excluded.notes, papers = excluded.papers, updated_at = now()', [userId, x.people, x.notes, JSON.stringify(x.papers)]);
