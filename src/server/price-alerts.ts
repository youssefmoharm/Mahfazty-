import 'server-only';
import nodemailer from 'nodemailer';
import type { QueryResultRow } from 'pg';
import type { Lang } from '@/lib/i18n';
import { isReached, priceMail, priceNow, type PriceAlert } from '@/lib/price-alerts';
import { asJob, type Query } from './db';
import { loadMarket } from './records';

/** Email goes through a Gmail account with an app password: free, and needs no domain. Without one, alerts show in the app only. */
export const canMail = () => !!process.env.GMAIL_USER && !!process.env.GMAIL_APP_PASSWORD;
const FIELDS = 'id, symbol, fineness, price, rises, reached_at, reached_price, email, lang';
const read = (r: QueryResultRow): PriceAlert & { lang: Lang } => ({ id: r.id, symbol: r.symbol, fineness: r.fineness, price: r.price, rises: r.rises, reachedAt: r.reached_at ? new Date(r.reached_at).toISOString() : null, reachedPrice: r.reached_price, email: r.email, lang: r.lang });
export const loadPriceAlerts = async (q: Query, userId: string) => (await q(`select ${FIELDS} from app.price_alerts where user_id = $1 order by reached_at desc nulls last, created_at`, [userId])).rows.map(r => read(r));

/** Runs after prices change. An alert is marked once, and an email that failed is tried again for a day. */
export async function checkPriceAlerts(): Promise<{ reached: number; mailed: number }> {
  let reached = 0, mailed = 0;
  const waiting = await asJob(async q => {
    const market = await loadMarket(q);
    for (const r of (await q(`select ${FIELDS} from app.price_alerts where reached_at is null`)).rows) {
      const a = read(r), now = priceNow(a, market);
      if (now && isReached(a, now)) reached += (await q('update app.price_alerts set reached_at = now(), reached_price = $2 where id = $1 and reached_at is null', [a.id, now.toDecimalPlaces(4).toFixed()])).rowCount ?? 0;
    }
    return canMail() ? (await q(`select ${FIELDS} from app.price_alerts where email is not null and mailed_at is null and reached_at > now() - interval '1 day' limit 50`)).rows.map(r => read(r)) : [];
  });
  if (waiting.length) {
    const from = process.env.GMAIL_USER!, post = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: from, pass: process.env.GMAIL_APP_PASSWORD! }, connectionTimeout: 10_000, socketTimeout: 15_000 });
    for (const a of waiting) try {
      // Claimed before sending, so two runs at once never send it twice; given back if sending fails.
      if (!(await asJob(q => q('update app.price_alerts set mailed_at = now() where id = $1 and mailed_at is null', [a.id]))).rowCount) continue;
      await post.sendMail({ from: { name: 'محفظتى', address: from }, to: a.email!, ...priceMail(a, a.lang, process.env.SITE_URL ?? 'https://mymahfazty.vercel.app') }); mailed++;
    } catch (e) { console.error('A price alert was not emailed:', e instanceof Error ? e.message.replace(/\S+@\S+/g, '…') : e); await asJob(q => q('update app.price_alerts set mailed_at = null where id = $1', [a.id])).catch(() => {}); }
    post.close();
  }
  return { reached, mailed };
}
