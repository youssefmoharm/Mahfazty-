import 'server-only';
import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import { DAILY, KINDS, type Draft, type Report } from '@/lib/feedback';
import { requirePerson } from './auth';
import { asJob, asPerson } from './db';
import { canMail } from './price-alerts';

const owners = () => (process.env.OWNER_EMAILS ?? '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
/** The people who run Mahfazty, named in the settings of the server. Nobody else can open the reports. */
export const isOwner = (email: string) => owners().includes(email.trim().toLowerCase());
export const requireOwner = async () => { const me = await requirePerson(); return isOwner(me.email) ? me : null; };

/** False when the day's limit is reached. */
export const addReport = (userId: string, d: Draft, device: string, email: string | null) => asPerson(userId, async q => {
  await q('select pg_advisory_xact_lock(hashtextextended($1, 0))', [userId]);
  if ((await q<{ n: number }>("select count(*)::int as n from app.feedback where user_id = $1 and created_at > now() - interval '1 day'", [userId])).rows[0]!.n >= DAILY) return false;
  await q('insert into app.feedback (id, user_id, kind, message, page, device, email) values ($1, $2, $3, $4, $5, $6, $7)', [randomUUID(), userId, d.kind, d.message, d.page, device.slice(0, 60), email]);
  return true;
});
/** Tells the owners by email, when the same free Gmail settings as price alerts are there. The report is kept either way. */
export async function tellOwners(d: Draft) {
  const to = owners(), from = process.env.GMAIL_USER;
  if (!to.length || !from || !canMail()) return;
  const post = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: from, pass: process.env.GMAIL_APP_PASSWORD! }, connectionTimeout: 10_000, socketTimeout: 15_000 });
  try { await post.sendMail({ from: { name: 'محفظتى', address: from }, to, subject: `بلاغ جديد: ${KINDS[d.kind][0]}`, text: `${d.message}\n\n${d.page}\n${process.env.SITE_URL ?? 'https://mymahfazty.vercel.app'}/feedback` }); }
  catch (e) { console.error('A report was not emailed:', e instanceof Error ? e.message.replace(/\S+@\S+/g, '…') : e); } finally { post.close(); }
}
export const loadReports = () => asJob(async q => (await q('select id, kind, message, page, device, email, created_at, done_at from app.feedback order by done_at is not null, created_at desc limit 200')).rows.map((r): Report => ({ id: r.id, kind: r.kind, message: r.message, page: r.page, device: r.device, email: r.email, at: r.created_at.toISOString(), done: !!r.done_at })));
export const settle = (id: string, done: boolean) => asJob(q => q('update app.feedback set done_at = case when $2 then now() end where id = $1', [id, done]));
