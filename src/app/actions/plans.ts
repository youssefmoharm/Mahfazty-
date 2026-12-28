'use server';
import { BLANK, DRIFTS, MONTHS, readMix } from '@/lib/checkup';
import { challengeState, type Challenge } from '@/lib/challenges';
import { isId, type Values } from '@/lib/entry';
import { tr, today } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { KINDS, MOST, PAYERS, STARTERS, nextYear, type Mine, type Plan, type PlanItem } from '@/lib/plans';
import { change, clean, refuse, type Result } from '@/server/change';
import type { Query } from '@/server/db';
import { isDay, reader, reload } from '@/server/form';
import { loadChallenges, loadCheckup, loadPlanners } from '@/server/records';

const MAX = 1e12;
export async function saveCheckup(raw: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang }) => {
    const r = reader(v, lang), monthly = r.number('monthly', MAX), months = MONTHS.find(n => String(n) === v.months) ?? BLANK.months;
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    await q('insert into app.checkup (user_id, monthly, months) values ($1, $2, $3) on conflict (user_id) do update set monthly = $2, months = $3', [userId, monthly, months]);
    return { ok: true, id: userId };
  });
}
export async function saveMix(raw: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang }) => {
    const mix = readMix(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim() || '0']))), drift = DRIFTS.find(n => String(n) === v.drift) ?? BLANK.drift;
    if (!mix) return refuse(lang, 'النسب لازم تبقى أرقام صحيحة ومجموعها 100%.', 'The shares have to be whole numbers that add up to 100%.');
    await q('insert into app.checkup (user_id, mix, drift) values ($1, $2, $3) on conflict (user_id) do update set mix = $2, drift = $3', [userId, JSON.stringify(mix), drift]);
    return { ok: true, id: userId };
  });
}
export const clearMix = async (): Promise<Result> => change(async ({ q, userId }) => { await q('update app.checkup set mix = null where user_id = $1', [userId]); return { ok: true, id: userId }; });

const keepItems = (q: Query, id: string, items: PlanItem[]) => q('update app.plans set items = $2 where id = $1', [id, JSON.stringify(items)]);
const add = (q: Query, userId: string, p: Plan) => q('insert into app.plans (id, user_id, kind, name, due_on, saved, mine, items) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (id) do nothing', [p.id, userId, p.kind, p.name, p.dueOn, p.saved, p.mine, JSON.stringify(p.items)]);
const FULL = ['عندك 20 خطة. امسح واحدة الأول.', 'You have 20 plans already. Delete one first.'] as const;
/** A new plan with the starting items that were given an amount. The rest are left out, and can be added later. */
export async function addPlan(raw: unknown, id: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang }) => {
    const kind = KINDS.find(k => k === v.kind); if (!isId(id) || !kind) return reload(lang);
    const r = reader(v, lang), name = r.name(), dueOn = v.dueOn ? r.day('dueOn', false) : null, mine = mineOf(v, kind);
    const items = STARTERS[kind].items.flatMap(([n, payer], i): PlanItem[] => {
      const planned = v[`a${i}`]?.trim() ? r.number(`a${i}`, MAX) : null, last = kind === 'season' && v[`l${i}`]?.trim() ? r.number(`l${i}`, MAX) : null, on = kind === 'school' && v[`d${i}`] ? r.day(`d${i}`, false) : null;
      return planned || last ? [{ id: crypto.randomUUID(), name: r.t(n), planned: planned ?? '0', paid: '0', last, payer, dueOn: on }] : [];
    });
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    if ((await loadPlanners(q, userId)).filter(p => p.id !== id).length >= 20) return refuse(lang, ...FULL);
    await add(q, userId, { id, kind, name, dueOn, saved: '0', mine, items });
    return { ok: true, id };
  });
}
const mineOf = (v: Values, kind: Plan['kind']): Mine => (kind === 'wedding' ? PAYERS.find((p): p is Exclude<typeof p, 'together'> => p === v.mine && p !== 'together') ?? 'all' : 'all');
async function planOf(q: Query, userId: string, id: unknown) { return isId(id) ? (await loadPlanners(q, userId)).find(p => p.id === id) : undefined; }

export async function changePlan(raw: unknown, id: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang }) => {
    const p = await planOf(q, userId, id); if (!p) return reload(lang);
    const r = reader(v, lang), name = r.name(), dueOn = v.dueOn ? r.day('dueOn', false) : null, saved = r.number('saved', MAX, 2, true);
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    await q('update app.plans set name = $2, due_on = $3, saved = $4, mine = $5 where id = $1', [p.id, name, dueOn, saved, mineOf(v, p.kind)]);
    return { ok: true, id: p.id };
  });
}
/** Adds an item, or changes the one with this id. */
export async function savePlanItem(raw: unknown, planId: unknown, itemId: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang }) => {
    const p = await planOf(q, userId, planId); if (!p || !isId(itemId)) return reload(lang);
    const old = p.items.find(i => i.id === itemId), r = reader(v, lang), name = r.name(), planned = r.number('planned', MAX, 2, true), paid = r.number('paid', MAX, 2, true), last = v.last?.trim() ? r.number('last', MAX) : null, dueOn = v.dueOn ? r.day('dueOn', false) : null;
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    if (!old && p.items.length >= MOST) return refuse(lang, `الخطة وصلت لـ${MOST} بند.`, `This plan has reached ${MOST} items.`);
    const item: PlanItem = { id: itemId, name, planned: planned!, paid: paid!, last, payer: p.kind === 'wedding' ? PAYERS.find(x => x === v.payer) ?? null : null, dueOn };
    await keepItems(q, p.id, old ? p.items.map(i => (i.id === itemId ? item : i)) : [...p.items, item]);
    return { ok: true, id: itemId };
  });
}
/** One tap for something that was paid in full. */
export const payPlanItem = async (planId: unknown, itemId: unknown): Promise<Result> => change(async ({ q, userId, lang }) => {
  const p = await planOf(q, userId, planId), i = p?.items.find(x => x.id === itemId); if (!p || !i) return reload(lang);
  await keepItems(q, p.id, p.items.map(x => (x.id === i.id ? { ...x, paid: D.max(x.paid, x.planned).toFixed() } : x))); return { ok: true, id: i.id };
});
export const removePlanItem = async (planId: unknown, itemId: unknown): Promise<Result> => change(async ({ q, userId, lang }) => {
  const p = await planOf(q, userId, planId); if (!p || typeof itemId !== 'string') return reload(lang);
  await keepItems(q, p.id, p.items.filter(x => x.id !== itemId)); return { ok: true, id: itemId };
});
export const removePlan = async (id: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(id)) return reload(lang); await q('delete from app.plans where id = $1', [id]); return { ok: true, id }; });
export async function repeatPlan(raw: unknown, from: unknown, id: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang }) => {
    const p = await planOf(q, userId, from); if (!p || !isId(id)) return reload(lang);
    const r = reader(v, lang), name = r.name(), dueOn = v.dueOn ? r.day('dueOn', false) : null;
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    if ((await loadPlanners(q, userId)).filter(x => x.id !== id).length >= 20) return refuse(lang, ...FULL);
    await add(q, userId, { id, ...nextYear(p, name, dueOn) });
    return { ok: true, id };
  });
}

export async function addChallenge(raw: unknown, id: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang }) => {
    if (!isId(id)) return reload(lang);
    const r = reader(v, lang), name = r.name(), amount = r.number('amount', 1e9), weeks = r.whole('weeks', 2, 52), startsOn = r.day('startsOn', false);
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    if ((await loadChallenges(q, userId)).filter(c => c.id !== id).length >= 20) return refuse(lang, 'عندك 20 تحدي. امسح واحد الأول.', 'You have 20 challenges already. Delete one first.');
    await q('insert into app.challenges (id, user_id, name, amount, grows, weeks, starts_on) values ($1, $2, $3, $4, $5, $6, $7) on conflict (id) do nothing', [id, userId, name, amount, v.grows === 'yes', weeks, startsOn]);
    return { ok: true, id };
  });
}
/** Ticks a week, or takes the tick back. A week that has not come yet can't be ticked. */
export const tickWeek = async (id: unknown, week: unknown, on: unknown): Promise<Result> => change(async ({ q, userId, lang }) => {
  const c: Challenge | undefined = (await loadChallenges(q, userId)).find(x => x.id === id), n = Number(week); if (!c || !Number.isInteger(n) || n < 1 || n > c.weeks) return reload(lang);
  if (on === true && n > challengeState(c, today()).now) return refuse(lang, 'الأسبوع ده لسه ماجاش.', 'That week has not come yet.');
  await q('update app.challenges set done = $2 where id = $1', [c.id, on === true ? [...new Set([...c.done, n])].sort((a, b) => a - b) : c.done.filter(x => x !== n)]);
  return { ok: true, id: c.id };
});
export const removeChallenge = async (id: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(id)) return reload(lang); await q('delete from app.challenges where id = $1', [id]); return { ok: true, id }; });
