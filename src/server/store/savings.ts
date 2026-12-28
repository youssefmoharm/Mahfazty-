import 'server-only';
import type { Certificate, Circle, Plans } from '@/lib/savings';
import type { Query } from '../db';

/** Certificates and savings circles. Weddings, schools and seasons are in `planners`. */
export async function loadPlans(q: Query, userId: string): Promise<Plans> {
  const certificates = await q('select * from app.certificates where user_id = $1 order by ends_on, asset_id', [userId]), circles = await q('select * from app.circles where user_id = $1 order by starts_on, asset_id', [userId]);
  return {
    certificates: certificates.rows.map((c): Certificate => ({ assetId: c.asset_id, rates: c.rates.map(String), pays: c.pays, startsOn: c.starts_on, endsOn: c.ends_on })),
    circles: circles.rows.map((c): Circle => ({ assetId: c.asset_id, liabilityId: c.liability_id, installment: c.installment, every: c.every, members: c.members, turn: c.turn, startsOn: c.starts_on, paidBefore: c.paid_before, receivedBefore: c.received_before })),
  };
}

export const addCertificate = (q: Query, userId: string, c: Certificate) => q('insert into app.certificates (asset_id, user_id, rates, pays, starts_on, ends_on) values ($1, $2, $3, $4, $5, $6)', [c.assetId, userId, c.rates, c.pays, c.startsOn, c.endsOn]);
/** False when the person has no such certificate. */
export const changeCertificate = async (q: Query, userId: string, c: Certificate) => !!(await q('update app.certificates set rates = $1, pays = $2, starts_on = $3, ends_on = $4 where asset_id = $5 and user_id = $6', [c.rates, c.pays, c.startsOn, c.endsOn, c.assetId, userId])).rowCount;
export const addCircle = (q: Query, userId: string, c: Circle) => q('insert into app.circles (asset_id, user_id, liability_id, installment, every, members, turn, starts_on, paid_before, received_before) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)', [c.assetId, userId, c.liabilityId, c.installment, c.every, c.members, c.turn, c.startsOn, c.paidBefore, c.receivedBefore]);
export const changeCircle = (q: Query, userId: string, c: Pick<Circle, 'assetId' | 'turn' | 'startsOn'>) => q('update app.circles set turn = $1, starts_on = $2 where asset_id = $3 and user_id = $4', [c.turn, c.startsOn, c.assetId, userId]);
