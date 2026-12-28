import 'server-only';
import type { Use } from '@/lib/usage';
import type { Query } from '../db';

export const countUse = (q: Query, feature: string, first: boolean) => q('select app.count_use($1, $2)', [feature, first]);
/** Counts from a week before this day on. */
export const loadUses = async (q: Query, from: string): Promise<Use[]> => (await q('select on_date, feature, opens, devices from app.usage where on_date >= $1::date - 7', [from])).rows.map(r => ({ date: r.on_date, feature: r.feature, opens: r.opens, devices: r.devices }));
