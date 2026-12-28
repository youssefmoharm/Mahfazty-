'use server';
import { isId } from '@/lib/entry';
import { REPEATS } from '@/lib/schedule';
import { D } from '@/lib/ledger';
import { change, clean, refuse, type Result } from '@/server/change';
import { isDay, reader, reload } from '@/server/form';
import { loadPlans } from '@/server/records';

export async function saveDebtPlan(raw: unknown, debt: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang, portfolio }) => {
    if (!isId(debt) || !portfolio.liabilities.some(l => l.id === debt) || (await loadPlans(q, userId)).circles.some(c => c.liabilityId === debt)) return reload(lang);
    const r = reader(v, lang), installment = r.number('installment', 1e12), rate = r.number('rate', 200, 4, true), fee = r.number('earlyFee', 100, 3, true), day = r.day('startsOn', false);
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    await q('insert into app.debt_plans (liability_id, user_id, installment, rate, early_fee, starts_on) values ($1, $2, $3, $4, $5, $6) on conflict (liability_id) do update set installment = $3, rate = $4, early_fee = $5, starts_on = $6', [debt, userId, installment, rate, fee, day]);
    return { ok: true, id: debt };
  });
}
export const removeDebtPlan = async (debt: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(debt)) return reload(lang); await q('delete from app.debt_plans where liability_id = $1', [debt]); return { ok: true, id: debt }; });

export async function saveLease(raw: unknown, asset: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang, portfolio }) => {
    if (!isId(asset) || !portfolio.assets.some(a => a.id === asset && a.category === 'real_estate')) return reload(lang);
    const r = reader(v, lang), rent = r.number('rent', 1e12), increase = r.number('increase', 100, 3, true), from = r.day('startsOn', false), to = v.endsOn ? r.day('endsOn', false) : null, every = [1, 3, 6, 12].find(n => String(n) === v.every) ?? 1;
    if (to && to <= from) r.errors.endsOn = r.t(['لازم يبقى بعد البداية.', 'It has to be after the start.']);
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    await q('insert into app.leases (asset_id, user_id, rent, every, increase, starts_on, ends_on) values ($1, $2, $3, $4, $5, $6, $7) on conflict (asset_id) do update set rent = $3, every = $4, increase = $5, starts_on = $6, ends_on = $7', [asset, userId, rent, every, increase, from, to]);
    return { ok: true, id: asset };
  });
}
export const removeLease = async (asset: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(asset)) return reload(lang); await q('delete from app.leases where asset_id = $1', [asset]); return { ok: true, id: asset }; });

export async function addReminder(raw: unknown, id: unknown): Promise<Result> {
  const v = clean(raw);
  return change(async ({ q, userId, lang }) => {
    if (!isId(id)) return reload(lang);
    const r = reader(v, lang), title = r.name('title'), day = r.day('onDate', false), amount = v.amount?.trim() ? r.number('amount', 1e12) : null, every = REPEATS.find(([n]) => String(n) === v.every)?.[0] ?? 0;
    if (Object.keys(r.errors).length) return { ok: false, errors: r.errors };
    if (new D((await q('select count(*) as n from app.reminders')).rows[0]!.n).gte(100)) return refuse(lang, 'عندك 100 ميعاد. امسح واحد الأول.', 'You have 100 dates already. Delete one first.');
    await q('insert into app.reminders (id, user_id, title, on_date, every, amount) values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing', [id, userId, title, day, every, amount]);
    return { ok: true, id };
  });
}
/** Dealt with up to this day. A repeating one comes back on its next day. */
export const doneReminder = async (id: unknown, day: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(id) || typeof day !== 'string' || !isDay(day)) return reload(lang); await q('update app.reminders set done_until = $2 where id = $1', [id, day]); return { ok: true, id }; });
export const deleteReminder = async (id: unknown): Promise<Result> => change(async ({ q, lang }) => { if (!isId(id)) return reload(lang); await q('delete from app.reminders where id = $1', [id]); return { ok: true, id }; });
