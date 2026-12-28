import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { tr, type Lang } from '@/lib/i18n';
import { keysOf } from '@/lib/telegram';
import { SITE } from '../site';

export const canBot = () => !!process.env.TELEGRAM_BOT_TOKEN;
/** What Telegram sends with every message, so nobody else can pretend to be it. Made from the token, so there is one secret to keep. */
const secret = () => createHmac('sha256', process.env.TELEGRAM_BOT_TOKEN!).update('mahfazty webhook').digest('hex');
export const isTelegram = (sent: string | null) => { if (!canBot() || !sent) return false; const a = Buffer.from(sent), b = Buffer.from(secret()); return a.length === b.length && timingSafeEqual(a, b); };

/** The address holds the token, so a failure is described without it. */
export async function call<T = unknown>(method: string, body: object = {}): Promise<T | null> {
  const r = await fetch(`${process.env.TELEGRAM_API_URL ?? 'https://api.telegram.org'}/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(8000), headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  const x = (await r?.json().catch(() => null)) as { ok?: boolean; result?: T; error_code?: number } | null | undefined;
  if (!x?.ok) { console.error(`Telegram did not accept ${method}:`, x?.error_code ?? 'no answer'); return null; }
  return x.result ?? null;
}
let name: string | undefined;
export const botName = async () => (canBot() ? (name ??= (await call<{ username: string }>('getMe'))?.username) ?? null : null);
const hook = () => `${SITE}/api/telegram`;
export const isListening = async () => (await call<{ url: string }>('getWebhookInfo'))?.url === hook();
/** Tells Telegram where to send messages. Done once, by the people who run Mahfazty. */
export async function listen(): Promise<boolean> {
  if (!(await call('setWebhook', { url: hook(), secret_token: secret(), allowed_updates: ['message', 'callback_query'], drop_pending_updates: true, max_connections: 5 }))) return false;
  for (const lang of ['ar', 'en'] as const) { const t = tr(lang); await call('setMyCommands', { ...(lang === 'ar' ? {} : { language_code: 'en' }), commands: [{ command: 'worth', description: t(['صافي ثروتك', 'Your net worth']) }, { command: 'help', description: t(['تكتب إيه للبوت', 'What to write']) }, { command: 'stop', description: t(['افصل البوت', 'Disconnect the bot']) }] }); }
  return true;
}

export type Chat = string | number;
export const say = (chat: Chat, text: string, markup?: object) => call('sendMessage', { chat_id: chat, text: text.slice(0, 4000), link_preview_options: { is_disabled: true }, ...(markup ? { reply_markup: markup } : {}) });
export const keys = (lang: Lang) => ({ keyboard: keysOf(lang).map(r => r.map(text => ({ text }))), resize_keyboard: true, is_persistent: true });
export const app = (lang: Lang, path: string) => ({ inline_keyboard: [[{ text: tr(lang)(['افتح محفظتى', 'Open Mahfazty']), url: SITE + path }]] });
export const both = (ar: string, en: string) => `${ar}\n\n${en}`;

type Place = { id: number; type: string };
/** A press on a button under one of the bot's messages. */
export interface Tap { id: string; data?: string; message?: { message_id: number; chat: Place } }
export interface Update { message?: { chat: Place; text?: string }; callback_query?: Tap }
