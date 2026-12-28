import 'server-only';
import { cairoDay } from '@/lib/i18n';
import type { Car, CarDate, DebtPlan, Lease, Owed, Reminder, Schedule } from '@/lib/schedule';
import type { Query } from '../db';
import { loadPlanners } from './planners';

/** Everything with a date of its own: installments, rent, reminders, money lent and cars. */
export async function loadSchedule(q: Query, userId: string): Promise<Schedule> {
  const debts = await q('select * from app.debt_plans where user_id = $1 order by created_at, liability_id', [userId]), leases = await q('select * from app.leases where user_id = $1 order by created_at, asset_id', [userId]), reminders = await q('select * from app.reminders where user_id = $1 order by on_date, id', [userId]);
  return {
    debts: debts.rows.map((d): DebtPlan => ({ liabilityId: d.liability_id, installment: d.installment, rate: d.rate, earlyFee: d.early_fee, startsOn: d.starts_on })),
    leases: leases.rows.map((l): Lease => ({ assetId: l.asset_id, rent: l.rent, every: l.every, increase: l.increase, startsOn: l.starts_on, endsOn: l.ends_on, createdOn: cairoDay(l.created_at) })),
    reminders: reminders.rows.map((r): Reminder => ({ id: r.id, title: r.title, onDate: r.on_date, every: r.every, amount: r.amount, doneUntil: r.done_until })),
    owed: (await q('select asset_id, due_on from app.owed where user_id = $1 order by due_on nulls last, asset_id', [userId])).rows.map((o): Owed => ({ assetId: o.asset_id, dueOn: o.due_on })),
    cars: (await q('select * from app.cars where user_id = $1 order by created_at, asset_id', [userId])).rows.map((c): Car => ({ assetId: c.asset_id, licenceOn: c.licence_on, insuranceOn: c.insurance_on, servicedOn: c.serviced_on, serviceEvery: c.service_every })),
    plans: await loadPlanners(q, userId),
  };
}

export const saveDebtPlan = (q: Query, userId: string, d: DebtPlan) => q('insert into app.debt_plans (liability_id, user_id, installment, rate, early_fee, starts_on) values ($1, $2, $3, $4, $5, $6) on conflict (liability_id) do update set installment = $3, rate = $4, early_fee = $5, starts_on = $6', [d.liabilityId, userId, d.installment, d.rate, d.earlyFee, d.startsOn]);
export const removeDebtPlan = (q: Query, liabilityId: string) => q('delete from app.debt_plans where liability_id = $1', [liabilityId]);

export const saveLease = (q: Query, userId: string, l: Omit<Lease, 'createdOn'>) => q('insert into app.leases (asset_id, user_id, rent, every, increase, starts_on, ends_on) values ($1, $2, $3, $4, $5, $6, $7) on conflict (asset_id) do update set rent = $3, every = $4, increase = $5, starts_on = $6, ends_on = $7', [l.assetId, userId, l.rent, l.every, l.increase, l.startsOn, l.endsOn]);
export const removeLease = (q: Query, assetId: string) => q('delete from app.leases where asset_id = $1', [assetId]);

export const countReminders = async (q: Query) => Number((await q('select count(*) as n from app.reminders')).rows[0]!.n);
export const addReminder = (q: Query, userId: string, r: Omit<Reminder, 'doneUntil'>) => q('insert into app.reminders (id, user_id, title, on_date, every, amount) values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing', [r.id, userId, r.title, r.onDate, r.every, r.amount]);
export const doneReminder = (q: Query, id: string, until: string) => q('update app.reminders set done_until = $2 where id = $1', [id, until]);
export const removeReminder = (q: Query, id: string) => q('delete from app.reminders where id = $1', [id]);

export const addOwed = (q: Query, userId: string, o: Owed) => q('insert into app.owed (asset_id, user_id, due_on) values ($1, $2, $3)', [o.assetId, userId, o.dueOn]);
export const saveOwed = (q: Query, userId: string, o: Owed) => q('insert into app.owed (asset_id, user_id, due_on) values ($1, $2, $3) on conflict (asset_id) do update set due_on = $3', [o.assetId, userId, o.dueOn]);

export const saveCar = (q: Query, userId: string, c: Car) => q('insert into app.cars (asset_id, user_id, licence_on, insurance_on, serviced_on, service_every) values ($1, $2, $3, $4, $5, $6) on conflict (asset_id) do update set licence_on = $3, insurance_on = $4, serviced_on = $5, service_every = $6', [c.assetId, userId, c.licenceOn, c.insuranceOn, c.servicedOn, c.serviceEvery]);
const CAR_COLUMN: Record<CarDate, string> = { licence: 'licence_on', insurance: 'insurance_on', service: 'serviced_on' };
export const setCarDate = (q: Query, assetId: string, what: CarDate, on: string) => q(`update app.cars set ${CAR_COLUMN[what]} = $2 where asset_id = $1`, [assetId, on]);
export const removeCar = (q: Query, assetId: string) => q('delete from app.cars where asset_id = $1', [assetId]);
