import 'server-only';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { answer } from '@/lib/assistant';
import { prepareAsset, prepareTx } from '@/lib/entry';
import { tr, type Lang } from '@/lib/i18n';
import { fill, hear } from '@/lib/quick';
import { answerText, draftText, helpText, keysOf, orderOf, type Draft } from '@/lib/telegram';
import { profileOf } from './auth';
import { bookOf } from './book';
import { changeOf } from './change';
import { pricesOf } from './day-prices';
import { asPerson } from './db';
import { writeAsset, writeTx } from './entries';
import { loadGoals, loadZakat } from './records';

export const SITE = process.env.SITE_URL ?? 'https://mymahfazty.vercel.app';
const MINUTES = 15;
export const canBot = () => !!process.env.TELEGRAM_BOT_TOKEN;
/** What Telegram sends with every message, so nobody else can pretend to be it. Made from the token, so there is one secret to keep. */
const secret = () => createHmac('sha256', process.env.TELEGRAM_BOT_TOKEN!).update('mahfazty webhook').digest('hex');
export const isTelegram = (sent: string | null) => { if (!canBot() || !sent) return false; const a = Buffer.from(sent), b = Buffer.from(secret()); return a.length === b.length && timingSafeEqual(a, b); };
const hash = (code: string) => createHash('sha256').update(code).digest('hex');

/** The address holds the token, so a failure is described without it. */
async function call<T = unknown>(method: string, body: object = {}): Promise<T | null> {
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

/** A link that connects one chat, once, within 15 minutes. Only its hash is kept. */
export async function newCode(userId: string, consent: string): Promise<string> {
  const code = randomBytes(24).toString('base64url');
  await asPerson(userId, q => q(`insert into app.telegram (user_id, code_hash, code_until, consent_text) values ($1, $2, now() + interval '${MINUTES} minutes', $3) on conflict (user_id) do update set code_hash = $2, code_until = excluded.code_until, consent_text = $3`, [userId, hash(code), consent]));
  return code;
}
export const loadLink = (userId: string) => asPerson(userId, async q => ((await q<{ linked_at: Date | null }>('select linked_at from app.telegram where user_id = $1', [userId])).rows[0]?.linked_at ?? null));
/** Forgets the chat, and tells it so. */
export async function unlink(userId: string, lang: Lang) {
  const chat = await asPerson(userId, async q => (await q<{ chat_id: string | null }>('delete from app.telegram where user_id = $1 returning chat_id', [userId])).rows[0]?.chat_id);
  if (chat && canBot()) await say(chat, tr(lang)(['البوت اتفصل عن حسابك. اللي اتكتب قبل كده فاضل في المحادثة دي لحد ما تمسحها.', 'The bot is disconnected from your account. What was written before stays in this chat until you delete it.']), { remove_keyboard: true });
}

type Chat = string | number;
const say = (chat: Chat, text: string, markup?: object) => call('sendMessage', { chat_id: chat, text: text.slice(0, 4000), link_preview_options: { is_disabled: true }, ...(markup ? { reply_markup: markup } : {}) });
const keys = (lang: Lang) => ({ keyboard: keysOf(lang).map(r => r.map(text => ({ text }))), resize_keyboard: true, is_persistent: true });
const app = (lang: Lang, path: string) => ({ inline_keyboard: [[{ text: tr(lang)(['افتح محفظتى', 'Open Mahfazty']), url: SITE + path }]] });
const both = (ar: string, en: string) => `${ar}\n\n${en}`;

interface Update { message?: { chat: { id: number; type: string }; text?: string }; callback_query?: { id: string; data?: string; message?: { message_id: number; chat: { id: number; type: string } } } }
/** Answers one message. Whose records it opens depends only on which chat it came from. */
export async function handle(u: Update): Promise<void> {
  const from = u.message ?? u.callback_query?.message, chat = from?.chat; if (!chat) return;
  // In a group, everyone would see the answers.
  if (chat.type !== 'private') { if (u.message?.text?.startsWith('/')) await say(chat.id, both('البوت بيشتغل في محادثة خاصة بس.', 'The bot only works in a private chat.')); return; }
  const order = u.message?.text ? orderOf(u.message.text.slice(0, 500)) : null;
  if (order?.do === 'start') {
    const who = (await asPerson('', q => q<{ id: string | null }>('select app.telegram_link($1, $2) as id', [hash(order.code), chat.id]))).rows[0]!.id, p = who ? await profileOf(who) : null;
    if (!p) { await say(chat.id, both('اللينك ده خلص وقته أو اتستخدم قبل كده. اعمل واحد جديد من صفحة البوت في محفظتى.', 'This link has expired or was already used. Make a new one on the bot’s page in Mahfazty.'), app('ar', '/telegram')); return; }
    await say(chat.id, `${tr(p.lang)(['تمام، الشات ده بقى متوصل بمحفظتك.', 'Done. This chat is now connected to your Mahfazty.'])}\n\n${helpText(p.lang)}`, keys(p.lang)); return;
  }
  const id = (await asPerson('', q => q<{ id: string | null }>('select app.telegram_person($1) as id', [chat.id]))).rows[0]!.id, profile = id ? await profileOf(id) : null;
  if (!id || !profile) { if (u.callback_query) await call('answerCallbackQuery', { callback_query_id: u.callback_query.id }); await say(chat.id, both('الشات ده مش متوصل بحساب. افتح صفحة البوت في محفظتى ودوس «وصّل تليجرام».', 'This chat is not connected to an account. Open the bot’s page in Mahfazty and press “Connect Telegram”.'), app('ar', '/telegram')); return; }
  const { lang } = profile, t = tr(lang);
  if (u.callback_query) { await settle(id, lang, u.callback_query, chat.id); return; }
  if (!order) { await say(chat.id, t(['بقرا الكلام المكتوب بس. للصوت استخدم الإدخال السريع في التطبيق.', 'I only read text. For voice, use fast entry in the app.']), app(lang, '/quick')); return; }
  if (order.do === 'help') { await say(chat.id, helpText(lang), keys(lang)); return; }
  if (order.do === 'stop') { await unlink(id, lang); return; }

  const { portfolio, market, totals, snapshots, plans, view, f, today: day } = await bookOf({ id, profile });
  if (order.do === 'ask') {
    const more = await asPerson(id, async q => ({ goals: await loadGoals(q, id), rules: await loadZakat(q, id) }));
    await say(chat.id, answerText(answer(order.ask, { portfolio, totals, market, snapshots, plans, alerts: [], ...more, today: day, lang, f }), lang, view.hide), keys(lang)); return;
  }
  const heard = hear(order.text, day), filled = heard ? fill(heard.heard, order.text, portfolio, a => totals.ledger.positions.get(a)?.count ?? 0, day) : null;
  // A sentence only half understood is never guessed at.
  if (!heard?.sure || !filled) { await say(chat.id, t(['مافهمتش الجملة كويس، ومفيش حاجة اتسجلت. اكتب عملت إيه وبكام، زي «اشتريت 5 جرام دهب عيار 21 بـ 32 ألف»، أو سجّلها من التطبيق.', 'I did not fully understand that, and nothing was recorded. Say what you did and for how much, such as “Bought 5 grams of 21 karat gold for 32,000”, or record it in the app.']), app(lang, '/quick')); return; }
  if (filled.form === 'none') { await say(chat.id, t({ asset: ['مالقيتش الأصل ده عندك، فمفيش حاجة اتسجلت.', 'You have no such asset, so nothing was recorded.'], debt: ['مالقيتش الالتزام ده عندك، فمفيش حاجة اتسجلت.', 'You have no such liability, so nothing was recorded.'], cash: ['مالقيتش حساب كاش مناسب، فمفيش حاجة اتسجلت.', 'You have no matching cash account, so nothing was recorded.'], savings: ['دي بتتسجل من التطبيق عشان مواعيدها.', 'This is recorded in the app, because of its dates.'] }[filled.why] as [string, string]), app(lang, '/quick')); return; }
  const draft: Draft = filled.form === 'asset' ? { id: randomUUID(), other: randomUUID(), form: 'asset', category: filled.category, values: { ...filled.values, category: filled.category } } : { id: randomUUID(), other: randomUUID(), form: 'tx', values: filled.values };
  const c = { portfolio, market, today: day, lang, day: await pricesFor(draft) }, p = draft.form === 'asset' ? prepareAsset(draft.values, { asset: draft.other, tx: draft.id }, c) : prepareTx(draft.values, { tx: draft.id, liability: draft.other }, c), problem = Object.values(p.errors)[0];
  if (problem || !p.tx || !p.next) { await say(chat.id, `${t(['مفيش حاجة اتسجلت.', 'Nothing was recorded.'])} ${problem ?? ''}`.trim(), app(lang, '/quick')); return; }
  await asPerson(id, q => q('update app.telegram set draft = $2 where user_id = $1', [id, JSON.stringify(draft)]));
  await say(chat.id, draftText(p.tx, p.asset && draft.form === 'asset' ? p.asset : undefined, p.next, lang, { unlinked: filled.form === 'asset' && filled.unlinked, twin: p.twin }), { inline_keyboard: [[{ text: t(['سجّلها', 'Save']), callback_data: `save:${draft.id}` }, { text: t(['إلغاء', 'Cancel']), callback_data: `drop:${draft.id}` }]] });
}
const pricesFor = async (d: Draft) => { const on = d.values.acquiredOn; if (!on) return null; try { return await pricesOf(on); } catch { return null; } };

/** A tap on Save or Cancel. Only the latest entry waits, so an old button can't record something twice. */
async function settle(id: string, lang: Lang, tap: NonNullable<Update['callback_query']>, chat: Chat) {
  const t = tr(lang), [what, which] = (tap.data ?? '').split(':'), at = tap.message!.message_id, finish = async (text: string) => { await call('answerCallbackQuery', { callback_query_id: tap.id }); await call('editMessageText', { chat_id: chat, message_id: at, text }); };
  const draft = await asPerson(id, async q => ((await q<{ draft: Draft | null }>('select draft from app.telegram where user_id = $1', [id])).rows[0]?.draft ?? null));
  if (!draft || draft.id !== which) { await call('answerCallbackQuery', { callback_query_id: tap.id, text: t(['دي مش مستنية تأكيد.', 'This one is not waiting to be saved.']) }); return; }
  if (what !== 'save') { await asPerson(id, q => q('update app.telegram set draft = null where user_id = $1', [id])); await finish(t(['اتلغت، ومفيش حاجة اتسجلت.', 'Cancelled. Nothing was recorded.'])); return; }
  const day = await pricesFor(draft), r = await changeOf(id, lang, async c => {
    const done = draft.form === 'asset' ? await writeAsset(c, draft.values, { asset: draft.other, tx: draft.id }, day) : await writeTx(c, draft.values, { tx: draft.id, liability: draft.other }, day);
    if (done.ok) await c.q('update app.telegram set draft = null where user_id = $1', [id]); return done;
  });
  if (!r.ok) { await call('answerCallbackQuery', { callback_query_id: tap.id }); await say(chat, `${t(['مفيش حاجة اتسجلت.', 'Nothing was recorded.'])} ${Object.values(r.errors)[0] ?? ''}`.trim(), app(lang, '/quick')); return; }
  await finish(`${t(['اتسجلت ✓', 'Recorded ✓'])}\n${draft.form === 'asset' ? `${SITE}/assets/${draft.other}` : `${SITE}/transactions/${draft.id}`}`);
}
