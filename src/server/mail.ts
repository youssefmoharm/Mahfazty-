import 'server-only';
import nodemailer from 'nodemailer';

/** Email goes through a Gmail account with an app password: free, and needs no domain. Without one, nothing is emailed. */
export const canMail = () => !!process.env.GMAIL_USER && !!process.env.GMAIL_APP_PASSWORD;
export interface Mail { to: string | string[]; subject: string; text: string; html?: string }
/** What the rest of the app knows about sending email. Another provider only has to offer these two. */
export interface Post { send: (mail: Mail) => Promise<unknown>; close: () => void }
export function openPost(): Post {
  const from = process.env.GMAIL_USER!, post = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: from, pass: process.env.GMAIL_APP_PASSWORD! }, connectionTimeout: 10_000, socketTimeout: 15_000 });
  return { send: mail => post.sendMail({ from: { name: 'محفظتى', address: from }, ...mail }), close: () => post.close() };
}
/** Why an email was not sent, without anyone's address in it. */
export const mailError = (e: unknown) => (e instanceof Error ? e.message.replace(/\S+@\S+/g, '…') : e);
