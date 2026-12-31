'use server';
import { isId } from '@/lib/entry';
import { REPEATS, type Reminder } from '@/lib/schedule';
import { change, clean, refuse, type Result } from '@/server/change';
import { isDay, reader, reload } from '@/server/form';
import { loadPlans } from '@/server/store/savings';
import * as schedule from '@/server/store/schedule';

export async function saveDebtPlan(raw: unknown, debt: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang, portfolio }) => {
    if (!isId(debt) || !portfolio.liabilities.some(l => l.id === debt) || (await loadPlans(q, userId)).circles.some(c => c.liabilityId === debt)) return reload(lang);
    const r = reader(v, lang), installment = r.number('installment', 1e12), rate = r.number('rate', 200, 4, true), fee = r.number('earlyFee', 100, 3, true), day = r.day('startsOn', false);
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    await schedule.saveDebtPlan(q, userId, { liabilityId: debt, installment: installment!, rate: rate!, earlyFee: fee!, startsOn: day });
    return { ok: true, id: debt };
  });
}
export const removeDebtPlan = async (debt: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(debt)) return reload(lang); await schedule.removeDebtPlan(q, debt); return { ok: true, id: debt }; });

export async function saveLease(raw: unknown, asset: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang, portfolio }) => {
    if (!isId(asset) || !portfolio.assets.some(a => a.id === asset && a.category === 'real_estate')) return reload(lang);
    const r = reader(v, lang), rent = r.number('rent', 1e12), increase = r.number('increase', 100, 3, true), from = r.day('startsOn', false), to = v.endsOn ? r.day('endsOn', false) : null, every = ([1, 3, 6, 12] as const).find(n => String(n) === v.every) ?? 1;
    if (to && to <= from) r.errors.endsOn = r.t(['لازم يبقى بعد البداية.', 'It has to be after the start.']);
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    await schedule.saveLease(q, userId, { assetId: asset, rent: rent!, every, increase: increase!, startsOn: from, endsOn: to });
    return { ok: true, id: asset };
  });
}
export const removeLease = async (asset: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(asset)) return reload(lang); await schedule.removeLease(q, asset); return { ok: true, id: asset }; });

export async function addReminder(raw: unknown, id: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang }) => {
    if (!isId(id)) return reload(lang);
    const r = reader(v, lang), title = r.name('title'), day = r.day('onDate', false), amount = v.amount?.trim() ? r.number('amount', 1e12) : null, every = (REPEATS.find(([n]) => String(n) === v.every)?.[0] ?? 0) as Reminder['every'];
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    if ((await schedule.countReminders(q)) >= 100) return refuse(lang, 'عندك 100 ميعاد. امسح واحد الأول.', 'You have 100 dates already. Delete one first.');
    await schedule.addReminder(q, userId, { id, title, onDate: day, every, amount });
    return { ok: true, id };
  });
}
/** Dealt with up to this day. A repeating one comes back on its next day. */
export const doneReminder = async (id: unknown, day: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(id) || typeof day !== 'string' || !isDay(day)) return reload(lang); await schedule.doneReminder(q, id, day); return { ok: true, id }; });
export const deleteReminder = async (id: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(id)) return reload(lang); await schedule.removeReminder(q, id); return { ok: true, id }; });
