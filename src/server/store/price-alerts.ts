import 'server-only';
import type { QueryResultRow } from 'pg';
import type { Lang } from '@/lib/i18n';
import type { PriceAlert } from '@/lib/price-alerts';
import type { Query } from '../db';

/** An alert, with the language its email is written in. */
export type Waiting = PriceAlert & { lang: Lang };
const FIELDS = 'id, symbol, fineness, price, rises, reached_at, reached_price, email, lang';
const read = (r: QueryResultRow): Waiting => ({ id: r.id, symbol: r.symbol, fineness: r.fineness, price: r.price, rises: r.rises, reachedAt: r.reached_at ? new Date(r.reached_at).toISOString() : null, reachedPrice: r.reached_price, email: r.email, lang: r.lang });
export const loadPriceAlerts = async (q: Query, userId: string) => (await q(`select ${FIELDS} from app.price_alerts where user_id = $1 order by reached_at desc nulls last, created_at`, [userId])).rows.map(r => read(r));
export const countPriceAlerts = async (q: Query) => Number((await q('select count(*) as n from app.price_alerts')).rows[0]!.n);
export const addPriceAlert = (q: Query, userId: string, a: Pick<Waiting, 'id' | 'symbol' | 'fineness' | 'price' | 'rises' | 'email' | 'lang'>) => q('insert into app.price_alerts (id, user_id, symbol, fineness, price, rises, email, lang) values ($1, $2, $3, $4, $5, $6, $7, $8)', [a.id, userId, a.symbol, a.fineness, a.price, a.rises, a.email, a.lang]);
export const removePriceAlert = async (q: Query, id: string) => !!(await q('delete from app.price_alerts where id = $1', [id])).rowCount;

export const notReached = async (q: Query) => (await q(`select ${FIELDS} from app.price_alerts where reached_at is null`)).rows.map(r => read(r));
/** False when another run marked it first. */
export const markReached = async (q: Query, id: string, price: string) => !!(await q('update app.price_alerts set reached_at = now(), reached_price = $2 where id = $1 and reached_at is null', [id, price])).rowCount;
/** Reached within a day, with an email still to send. */
export const toMail = async (q: Query) => (await q(`select ${FIELDS} from app.price_alerts where email is not null and mailed_at is null and reached_at > now() - interval '1 day' limit 50`)).rows.map(r => read(r));
/** Claimed before sending, so two runs at once never send it twice. False when it is already taken. */
export const claimMail = async (q: Query, id: string) => !!(await q('update app.price_alerts set mailed_at = now() where id = $1 and mailed_at is null', [id])).rowCount;
export const releaseMail = (q: Query, id: string) => q('update app.price_alerts set mailed_at = null where id = $1', [id]);
