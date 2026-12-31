import 'server-only';
import type { Goal } from '@/lib/goals';
import type { Query } from '../db';

export async function loadGoals(q: Query, userId: string): Promise<Goal[]> {
  return (await q('select id, name, target, currency, due_on, assets from app.goals where user_id = $1 order by created_at, id', [userId])).rows.map(r => ({ id: r.id, name: r.name, target: r.target, currency: r.currency, dueOn: r.due_on, assets: r.assets }));
}
export const hasGoal = async (q: Query, id: string) => !!(await q('select 1 from app.goals where id = $1', [id])).rowCount;
export const countGoals = async (q: Query) => Number((await q('select count(*) as n from app.goals')).rows[0]!.n);
const FIELDS = (g: Goal) => [g.name, g.target, g.currency, g.dueOn, g.assets];
export const addGoal = (q: Query, userId: string, g: Goal) => q('insert into app.goals (id, user_id, name, target, currency, due_on, assets) values ($1, $2, $3, $4, $5, $6, $7)', [g.id, userId, ...FIELDS(g)]);
export const changeGoal = (q: Query, userId: string, g: Goal) => q('update app.goals set name = $3, target = $4, currency = $5, due_on = $6, assets = $7 where id = $1 and user_id = $2', [g.id, userId, ...FIELDS(g)]);
export const removeGoal = async (q: Query, id: string) => !!(await q('delete from app.goals where id = $1', [id])).rowCount;
