import 'server-only';
import { randomUUID } from 'node:crypto';
import { prepareAsset, prepareTx } from '@/lib/entry';
import { tr, type Lang } from '@/lib/i18n';
import { fill, hear } from '@/lib/quick';
import { draftText, type Draft } from '@/lib/telegram';
import type { bookOf } from '../book';
import { changeOf } from '../change';
import { pricesOf } from '../day-prices';
import { asPerson } from '../db';
import { writeAsset, writeTx } from '../entries';
import { SITE } from '../site';
import { draftOf, saveDraft } from '../store/telegram';
import { app, call, say, type Chat, type Tap } from './api';

type Records = Pick<Awaited<ReturnType<typeof bookOf>>, 'portfolio' | 'market' | 'totals' | 'view' | 'today'>;
const pricesFor = async (d: Draft) => { const on = d.values.acquiredOn; if (!on) return null; try { return await pricesOf(on); } catch { return null; } };

/** Reads a sentence as an entry, shows what would be saved, and waits for a tap. */
export async function propose(id: string, text: string, { portfolio, market, totals, view: { lang }, today: day }: Records, chat: Chat): Promise<void> {
  const t = tr(lang), heard = hear(text, day), filled = heard ? fill(heard.heard, text, portfolio, a => totals.ledger.positions.get(a)?.count ?? 0, day) : null;
  // A sentence only half understood is never guessed at.
  if (!heard?.sure || !filled) { await say(chat, t(['مافهمتش الجملة كويس، ومفيش حاجة اتسجلت. اكتب عملت إيه وبكام، زي «اشتريت 5 جرام دهب عيار 21 بـ 32 ألف»، أو سجّلها من التطبيق.', 'I did not fully understand that, and nothing was recorded. Say what you did and for how much, such as “Bought 5 grams of 21 karat gold for 32,000”, or record it in the app.']), app(lang, '/quick')); return; }
  if (filled.form === 'none') { await say(chat, t({ asset: ['مالقيتش الأصل ده عندك، فمفيش حاجة اتسجلت.', 'You have no such asset, so nothing was recorded.'], debt: ['مالقيتش الالتزام ده عندك، فمفيش حاجة اتسجلت.', 'You have no such liability, so nothing was recorded.'], cash: ['مالقيتش حساب كاش مناسب، فمفيش حاجة اتسجلت.', 'You have no matching cash account, so nothing was recorded.'], savings: ['دي بتتسجل من التطبيق عشان مواعيدها.', 'This is recorded in the app, because of its dates.'] }[filled.why] as [string, string]), app(lang, '/quick')); return; }
  const draft: Draft = filled.form === 'asset' ? { id: randomUUID(), other: randomUUID(), form: 'asset', category: filled.category, values: { ...filled.values, category: filled.category } } : { id: randomUUID(), other: randomUUID(), form: 'tx', values: filled.values };
  const c = { portfolio, market, today: day, lang, day: await pricesFor(draft) }, p = draft.form === 'asset' ? prepareAsset(draft.values, { asset: draft.other, tx: draft.id }, c) : prepareTx(draft.values, { tx: draft.id, liability: draft.other }, c), problem = Object.values(p.errors)[0];
  if (problem || !p.tx || !p.next) { await say(chat, `${t(['مفيش حاجة اتسجلت.', 'Nothing was recorded.'])} ${problem ?? ''}`.trim(), app(lang, '/quick')); return; }
  await asPerson(id, q => saveDraft(q, id, draft));
  await say(chat, draftText(p.tx, p.asset && draft.form === 'asset' ? p.asset : undefined, p.next, lang, { unlinked: filled.form === 'asset' && filled.unlinked, twin: p.twin }), { inline_keyboard: [[{ text: t(['سجّلها', 'Save']), callback_data: `save:${draft.id}` }, { text: t(['إلغاء', 'Cancel']), callback_data: `drop:${draft.id}` }]] });
}

/** A tap on Save or Cancel. Only the latest entry waits, so an old button can't record something twice. */
export async function settle(id: string, lang: Lang, tap: Tap, chat: Chat) {
  const t = tr(lang), [what, which] = (tap.data ?? '').split(':'), at = tap.message!.message_id, finish = async (text: string) => { await call('answerCallbackQuery', { callback_query_id: tap.id }); await call('editMessageText', { chat_id: chat, message_id: at, text }); };
  const draft = await asPerson(id, q => draftOf(q, id));
  if (!draft || draft.id !== which) { await call('answerCallbackQuery', { callback_query_id: tap.id, text: t(['دي مش مستنية تأكيد.', 'This one is not waiting to be saved.']) }); return; }
  if (what !== 'save') { await asPerson(id, q => saveDraft(q, id, null)); await finish(t(['اتلغت، ومفيش حاجة اتسجلت.', 'Cancelled. Nothing was recorded.'])); return; }
  const day = await pricesFor(draft), r = await changeOf(id, lang, async c => {
    const done = draft.form === 'asset' ? await writeAsset(c, draft.values, { asset: draft.other, tx: draft.id }, day) : await writeTx(c, draft.values, { tx: draft.id, liability: draft.other }, day);
    if (done.ok) await saveDraft(c.q, id, null); return done;
  });
  if (!r.ok) { await call('answerCallbackQuery', { callback_query_id: tap.id }); await say(chat, `${t(['مفيش حاجة اتسجلت.', 'Nothing was recorded.'])} ${Object.values(r.errors)[0] ?? ''}`.trim(), app(lang, '/quick')); return; }
  await finish(`${t(['اتسجلت ✓', 'Recorded ✓'])}\n${draft.form === 'asset' ? `${SITE}/assets/${draft.other}` : `${SITE}/transactions/${draft.id}`}`);
}
