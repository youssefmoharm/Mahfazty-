import 'server-only';
import { answer, type Ask } from '@/lib/assistant';
import { tr } from '@/lib/i18n';
import { answerText, helpText, orderOf, type Order } from '@/lib/telegram';
import { profileOf } from '../auth';
import { bookOf } from '../book';
import { asPerson } from '../db';
import { loadGoals } from '../store/goals';
import { loadZakat } from '../store/zakat';
import { app, both, call, keys, say, type Update } from './api';
import { propose, settle } from './entry';
import { link, personOf, unlink } from './link';

type Person = Parameters<typeof bookOf>[0];

/** Does what a message asks for, for someone whose chat is connected. */
async function obey(order: Exclude<Order, { do: 'start' }>, who: Person, chat: number): Promise<unknown> {
  const { lang } = who.profile;
  switch (order.do) {
    case 'help': return say(chat, helpText(lang), keys(lang));
    case 'stop': return unlink(who.id, lang);
    case 'ask': return tell(order.ask, who, chat);
    case 'write': return propose(who.id, order.text, await bookOf(who), chat);
  }
}
async function tell(ask: Ask, who: Person, chat: number) {
  const { portfolio, market, totals, snapshots, plans, view, f, today } = await bookOf(who), { lang } = view;
  const more = await asPerson(who.id, async q => ({ goals: await loadGoals(q, who.id), rules: await loadZakat(q, who.id) }));
  return say(chat, answerText(answer(ask, { portfolio, totals, market, snapshots, plans, alerts: [], ...more, today, lang, f }), lang, view.hide), keys(lang));
}

/** Answers one message. Whose records it opens depends only on which chat it came from. */
export async function handle(u: Update): Promise<void> {
  const from = u.message ?? u.callback_query?.message, chat = from?.chat; if (!chat) return;
  // In a group, everyone would see the answers.
  if (chat.type !== 'private') { if (u.message?.text?.startsWith('/')) await say(chat.id, both('البوت بيشتغل في محادثة خاصة بس.', 'The bot only works in a private chat.')); return; }
  const order = u.message?.text ? orderOf(u.message.text.slice(0, 500)) : null;
  if (order?.do === 'start') { await connect(order.code, chat.id); return; }
  const id = await personOf(chat.id), profile = id ? await profileOf(id) : null;
  if (!id || !profile) { if (u.callback_query) await call('answerCallbackQuery', { callback_query_id: u.callback_query.id }); await say(chat.id, both('الشات ده مش متوصل بحساب. افتح صفحة البوت في محفظتى ودوس «وصّل تليجرام».', 'This chat is not connected to an account. Open the bot’s page in Mahfazty and press “Connect Telegram”.'), app('ar', '/telegram')); return; }
  if (u.callback_query) await settle(id, profile.lang, u.callback_query, chat.id);
  else if (order) await obey(order, { id, profile }, chat.id);
  else await say(chat.id, tr(profile.lang)(['بقرا الكلام المكتوب بس. للصوت استخدم الإدخال السريع في التطبيق.', 'I only read text. For voice, use fast entry in the app.']), app(profile.lang, '/quick'));
}

async function connect(code: string, chat: number) {
  const who = await link(code, chat), p = who ? await profileOf(who) : null;
  if (!p) { await say(chat, both('اللينك ده خلص وقته أو اتستخدم قبل كده. اعمل واحد جديد من صفحة البوت في محفظتى.', 'This link has expired or was already used. Make a new one on the bot’s page in Mahfazty.'), app('ar', '/telegram')); return; }
  await say(chat, `${tr(p.lang)(['تمام، الشات ده بقى متوصل بمحفظتك.', 'Done. This chat is now connected to your Mahfazty.'])}\n\n${helpText(p.lang)}`, keys(p.lang));
}
