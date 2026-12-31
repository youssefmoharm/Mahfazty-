import 'server-only';
import { readItems, type Plan, type PlanItem } from '@/lib/plans';
import type { Query } from '../db';

/** Weddings, schools and seasons. Certificates and circles are in `savings`. */
export async function loadPlanners(q: Query, userId: string): Promise<Plan[]> {
  return (await q('select * from app.plans where user_id = $1 order by created_at, id', [userId])).rows.map((p): Plan => ({ id: p.id, kind: p.kind, name: p.name, dueOn: p.due_on, saved: p.saved, mine: p.mine, items: readItems(p.items) }));
}
export const addPlanner = (q: Query, userId: string, p: Plan) => q('insert into app.plans (id, user_id, kind, name, due_on, saved, mine, items) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (id) do nothing', [p.id, userId, p.kind, p.name, p.dueOn, p.saved, p.mine, JSON.stringify(p.items)]);
export const changePlanner = (q: Query, p: Pick<Plan, 'id' | 'name' | 'dueOn' | 'saved' | 'mine'>) => q('update app.plans set name = $2, due_on = $3, saved = $4, mine = $5 where id = $1', [p.id, p.name, p.dueOn, p.saved, p.mine]);
export const saveItems = (q: Query, id: string, items: PlanItem[]) => q('update app.plans set items = $2 where id = $1', [id, JSON.stringify(items)]);
export const removePlanner = (q: Query, id: string) => q('delete from app.plans where id = $1', [id]);
