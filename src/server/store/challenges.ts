import 'server-only';
import type { Challenge } from '@/lib/challenges';
import type { Query } from '../db';

export async function loadChallenges(q: Query, userId: string): Promise<Challenge[]> {
  return (await q('select * from app.challenges where user_id = $1 order by created_at desc, id', [userId])).rows.map((c): Challenge => ({ id: c.id, name: c.name, amount: c.amount, grows: c.grows, weeks: c.weeks, startsOn: c.starts_on, done: c.done }));
}
export const addChallenge = (q: Query, userId: string, c: Omit<Challenge, 'done'>) => q('insert into app.challenges (id, user_id, name, amount, grows, weeks, starts_on) values ($1, $2, $3, $4, $5, $6, $7) on conflict (id) do nothing', [c.id, userId, c.name, c.amount, c.grows, c.weeks, c.startsOn]);
export const saveDone = (q: Query, id: string, done: number[]) => q('update app.challenges set done = $2 where id = $1', [id, done]);
export const removeChallenge = (q: Query, id: string) => q('delete from app.challenges where id = $1', [id]);
