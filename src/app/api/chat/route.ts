import { randomUUID } from 'node:crypto';
import type { Card } from '@/lib/chat';
import { isId } from '@/lib/entry';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { LONG, Spent, canChat, count, keep, loadChat, openAssistant, reply, worldOf } from '@/server/chat';

export const maxDuration = 60;

/** Answers one message as it is written: one JSON object a line. */
export async function POST(request: Request) {
  const { id: userId, profile } = await requirePerson(), t = tr(profile.lang), no = (status: number, kind: string, ar: string, en: string) => Response.json({ kind, error: t([ar, en]) }, { status });
  // Only the app's own pages may ask, so another site can't spend someone's questions.
  const origin = request.headers.get('origin'); if (!origin || new URL(origin).host !== request.headers.get('host')) return no(403, 'bad', 'الطلب ده مش من محفظتى.', 'This request did not come from Mahfazty.');
  const body = (await request.json().catch(() => null)) as { chat?: unknown; text?: unknown } | null, question = typeof body?.text === 'string' ? body.text.trim() : '', chatId = isId(body?.chat) ? body.chat : null;
  if (!question || question.length > 1000) return no(400, 'bad', 'اكتب رسالة لحد 1000 حرف.', 'Write a message of up to 1,000 characters.');
  if (!canChat()) return no(503, 'off', 'الشات لسه مش شغال. الأسئلة الجاهزة تحت شغالة.', 'Chat is not turned on yet. The ready questions below work.');
  if (!(await openAssistant(userId)).agreed) return no(403, 'consent', 'لازم توافق الأول.', 'You need to agree first.');
  if (chatId) { const chat = await loadChat(userId, chatId); if (!chat) return no(404, 'gone', 'المحادثة دي اتمسحت. ابدأ واحدة جديدة.', 'That conversation was deleted. Start a new one.'); if (chat.messages.length >= LONG) return no(409, 'long', 'المحادثة دي طولت أوي. ابدأ واحدة جديدة، والمساعد هيفضل فاكرك.', 'This conversation is very long. Start a new one; the assistant will still remember you.'); }
  if (!(await count(userId))) return no(429, 'limit', 'خلصت رسايل النهارده المجانية. ترجع بكرة، والأسئلة الجاهزة تحت شغالة.', 'Today’s free messages are used up. They come back tomorrow, and the ready questions below still work.');

  const fresh = randomUUID(), pen = new TextEncoder(); let said = '', open = true; const cards: Card[] = [];
  const stream = new ReadableStream<Uint8Array>({
    async start(out) {
      const send = (x: object) => { if (open) try { out.enqueue(pen.encode(`${JSON.stringify(x)}\n`)); } catch { open = false; } };
      try {
        for await (const x of reply(await worldOf(chatId), question, request.signal)) { if ('redo' in x) said = ''; if ('text' in x) said += x.text; if ('cards' in x) cards.push(...x.cards); send(x); }
        send({ done: await keep(userId, chatId, fresh, question, said, cards) });
      } catch (e) {
        // What was said is never logged.
        if (!request.signal.aborted) console.error('The assistant did not answer:', e instanceof Error ? e.message : 'unknown');
        if (said.trim()) await keep(userId, chatId, fresh, question, said, cards).then(id => send({ done: id }), () => {});
        send(e instanceof Spent ? { kind: 'limit', error: t(['الخدمة المجانية وصلت لحدها دلوقتي. جرّب كمان دقيقة، ولو فضلت كده ترجع بكرة. الأسئلة الجاهزة تحت شغالة.', 'The free service is at its limit right now. Try again in a minute; if it stays, it is back tomorrow. The ready questions below work.']) } : { kind: 'down', error: t(['المساعد مش بيرد دلوقتي. جرّب كمان شوية، والأسئلة الجاهزة تحت شغالة.', 'The assistant is not answering right now. Try again later; the ready questions below work.']) });
      }
      open = false; try { out.close(); } catch { /* the reader has left */ }
    },
    cancel() { open = false; },
  });
  return new Response(stream, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' } });
}
