import 'server-only';
import { CHAT_CONSENT, Gate, Known, TOOLS, calculateFor, factsOf, languageOf, natureOf, recent, redoNote, searchPast, systemPrompt, type Card, type Said } from '@/lib/chat';
import { readAsks, type Answer, type Ask } from '@/lib/assistant';
import { cairoDay, tr, type Lang } from '@/lib/i18n';
import { answerAll } from './assistant';
import { openBook } from './book';
import { asPerson } from './db';

/** Each has its own free allowance of about 100 requests and 200,000 tokens a day, so when one runs out the next takes over. */
export const MODELS = (process.env.AI_MODELS || 'openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b').split(',').map(m => m.trim()).filter(Boolean);
export const MINE = 30, EVERYONE = 100, MEMORIES = 40, CHATS = 200, LONG = 200;
export const canChat = () => !!process.env.GROQ_API_KEY;

export interface Memory { id: string; note: string; date: string }
export interface Chat { id: string; title: string; date: string }
export interface Message extends Said { id: string; cards: Card[] }
export async function openAssistant(userId: string) {
  return asPerson(userId, async q => {
    const r = (await q("select agreed_text, memory, case when used_on = (now() at time zone 'UTC')::date then used else 0 end as used from app.assistant")).rows[0];
    // Agreeing to an earlier text, about another provider, does not count for this one.
    return { ready: canChat(), agreed: !!r && (CHAT_CONSENT as readonly string[]).includes(r.agreed_text), memory: r?.memory ?? true, left: Math.max(0, MINE - (r?.used ?? 0)) };
  });
}
export const loadMemories = (userId: string) => asPerson(userId, async q => (await q('select id, note, created_at from app.memories order by created_at, id')).rows.map((r): Memory => ({ id: r.id, note: r.note, date: cairoDay(r.created_at) })));
export const loadChats = (userId: string, limit = CHATS) => asPerson(userId, async q => (await q('select id, title, updated_at from app.chats order by updated_at desc limit $1', [limit])).rows.map((r): Chat => ({ id: r.id, title: r.title, date: cairoDay(r.updated_at) })));
/** Null when there is no such conversation, or it is someone else's. */
export const loadChat = (userId: string, id: string) => asPerson(userId, async q => {
  const chat = (await q('select title from app.chats where id = $1', [id])).rows[0]; if (!chat) return null;
  const { rows } = await q('select id, role, content, cards, created_at from app.chat_messages where chat_id = $1 order by id', [id]);
  return { title: chat.title as string, messages: rows.map((r): Message => ({ id: r.id, role: r.role, content: r.content, cards: r.cards, date: cairoDay(r.created_at) })) };
});

type Call = { id: string; name: string; args: string };
type Wire = { role: string; content: string | null; tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[]; tool_call_id?: string };
export class Spent extends Error {}

/** One request, streamed. Moves to the next model when one is busy or used up, as long as nothing has been shown yet. */
async function* ask(messages: Wire[], tools: 'auto' | 'required' | null, state: { model: number }, signal: AbortSignal): AsyncGenerator<{ text: string } | { calls: Call[] }> {
  let spent = true, last = '';
  models: for (; state.model < MODELS.length; state.model++) {
    const model = MODELS[state.model]!, r = await fetch(`${process.env.GROQ_API_URL ?? 'https://api.groq.com/openai/v1'}/chat/completions`, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(40000)]), headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: true, temperature: 0.3, max_completion_tokens: 900, ...(tools ? { tools: TOOLS, tool_choice: tools } : {}), ...(model.includes('gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : { reasoning_effort: 'none' }) }),
    }).catch(e => { if (signal.aborted) throw e; last = 'no connection'; return null; });
    if (!r?.ok || !r.body) { if (r) { last = `${model} answered ${r.status}`; await r.body?.cancel(); } if (r?.status !== 429) spent = false; continue; }
    const calls: Call[] = [], reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buffer = '', given = false;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buffer += value; const lines = buffer.split('\n'); buffer = lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
        const x = JSON.parse(line.slice(5)) as { error?: { message?: string }; choices?: { delta?: { content?: string | null; tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[] } }[] };
        // A tool call written badly ends the stream with an error. The next model may still manage.
        if (x.error) { await reader.cancel().catch(() => {}); if (given) throw new Error('the model stopped halfway'); spent = false; last = `${model} stopped halfway`; continue models; }
        const d = x.choices?.[0]?.delta; if (d?.content) { given = true; yield { text: d.content }; }
        for (const c of d?.tool_calls ?? []) { const at = (calls[c.index] ??= { id: '', name: '', args: '' }); at.id ||= c.id ?? ''; at.name ||= c.function?.name ?? ''; at.args += c.function?.arguments ?? ''; }
      }
    }
    if (calls.length) yield { calls: calls.filter(Boolean) };
    return;
  }
  if (spent && MODELS.length) throw new Spent('every model has used up its free allowance');
  throw new Error(last || 'no model answered');
}

/** What an answer may draw on. Everything in it belongs to one person. */
export interface World {
  lang: Lang; today: string; said: Said[]; memory: boolean; memories: string[];
  lookUp: (asks: Ask[]) => Promise<Answer[]>; past: () => Promise<Said[]>; remember: (note: string) => Promise<boolean>;
}
/** The signed-in person's own records, conversations and memories. */
export async function worldOf(chatId: string | null): Promise<World> {
  const { person: { id }, view: { lang }, today } = await openBook(), [state, memories, chat] = await Promise.all([openAssistant(id), loadMemories(id), chatId ? loadChat(id, chatId) : null]);
  return {
    lang, today, said: chat?.messages ?? [], memory: state.memory, memories: state.memory ? memories.map(m => m.note) : [], lookUp: answerAll,
    past: () => asPerson(id, async q => (await q('select role, content, created_at from (select * from app.chat_messages where chat_id is distinct from $1 order by id desc limit 600) x order by id', [chatId])).rows.map((r): Said => ({ role: r.role, content: r.content, date: cairoDay(r.created_at) }))),
    remember: note => asPerson(id, async q => {
      const { rows } = await q<{ note: string }>('select note from app.memories'); if (rows.some(r => r.note === note)) return true;
      return rows.length < MEMORIES && !!(await q('insert into app.memories (id, user_id, note) values (gen_random_uuid(), $1, $2)', [id, note])).rowCount;
    }),
  };
}

/** `redo` takes back what this answer has said so far. */
export type Piece = { text: string } | { redo: true } | { cards: Card[] } | { noted: string };
/** Answers one message. The model sees the recent part of this conversation, what it remembers, and the figures it asks for. */
export async function* reply(w: World, question: string, signal: AbortSignal): AsyncGenerator<Piece> {
  const t = tr(w.lang), known = new Known(Number(w.today.slice(0, 4))).add(question, w.today, ...w.said.filter(m => m.role === 'user').map(m => m.content), ...w.memories);
  // Figures from today's part of the conversation still hold; older ones have to be looked up again.
  for (const m of w.said) if (m.role === 'assistant' && m.date === w.today) known.add(m.content);
  const messages: Wire[] = [{ role: 'system', content: systemPrompt({ ...w, reply: languageOf(question, w.lang) }) }, ...recent(w.said, w.today), { role: 'user', content: question }], pick = { model: 0 };
  let shown = false, held = 0, redone = false, tools: 'auto' | 'required' = 'auto';

  async function* use(c: Call): AsyncGenerator<Piece, string> {
    let a: Record<string, unknown>; try { a = JSON.parse(c.args || '{}') ?? {}; } catch { return '{"error":"not understood"}'; }
    if (c.name === 'look_up') {
      const asks = readAsks(a.asks); if (!asks.length) return '{"error":"unknown topic"}';
      const cards = (await w.lookUp(asks)).map((x, i): Card => ({ ...x, nature: natureOf(asks[i]!.topic) })), facts = factsOf(cards);
      known.add(facts); yield { cards }; return facts;
    }
    if (c.name === 'calculate') {
      const r = known.covers(`${a.a} ; ${a.b}`) ? calculateFor(a.a, a.op, a.b) : null; if (r === null) return '{"error":"use figures from look_up or from the person"}';
      known.add(r); return `{"result":${r}}`;
    }
    if (c.name === 'search_past') { const found = searchPast(await w.past(), String(a.words ?? '')); known.add(...found.map(m => `${m.date} ${m.content}`)); return JSON.stringify({ history: found, warning: 'figures here are from those dates, not today' }); }
    if (c.name === 'remember') {
      const note = typeof a.note === 'string' ? a.note.trim().slice(0, 300) : ''; if (!w.memory) return '{"error":"memory is off"}';
      if (!note || !known.covers(note)) return '{"error":"only what the person said"}';
      if (!(await w.remember(note))) return '{"error":"memory is full"}';
      yield { noted: note }; return '{"saved":true}';
    }
    return '{"error":"no such tool"}';
  }
  for (let round = 0; round < 5; round++) {
    const gate = new Gate(known), list: Call[] = []; let own = '';
    const show = (out: string): Piece[] => { shown ||= !!out.trim(); return out ? [{ text: out }] : []; };
    for await (const x of ask(messages, round < 4 ? tools : null, pick, signal)) { if ('calls' in x) list.push(...x.calls); else { own += x.text; yield* show(gate.push(x.text)); } }
    yield* show(gate.end());
    if (!list.length && gate.held.length && !redone && round < 4) { redone = true; tools = 'required'; shown = false; held = 0; yield { redo: true }; messages.push({ role: 'assistant', content: own }, { role: 'system', content: redoNote(gate.held) }); continue; }
    tools = 'auto'; held += gate.held.length; if (!list.length) break;
    if (own.trim()) yield { text: '\n' };
    messages.push({ role: 'assistant', content: own || null, tool_calls: list.map(c => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.args || '{}' } })) });
    for (const c of list) messages.push({ role: 'tool', tool_call_id: c.id, content: yield* use(c) });
  }
  if (held) yield { text: `${shown ? '\n\n' : ''}${t(['(شلت جملة كان فيها رقم مش طالع من حساباتك.)', '(I removed a sentence with a figure that did not come from your records.)'])}` };
  else if (!shown) yield { text: t(['ماعرفتش أجاوب على دي. جرّب تسألها بطريقة تانية.', 'I could not answer that. Try asking it another way.']) };
}

/** Keeps one exchange. Returns the conversation it belongs to. */
export const keep = (userId: string, chatId: string | null, fresh: string, question: string, said: string, cards: Card[]) => asPerson(userId, async q => {
  let id = chatId;
  if (!id) {
    id = fresh; await q('insert into app.chats (id, user_id, title) values ($1, $2, $3)', [id, userId, question.length > 60 ? `${question.slice(0, 59)}…` : question]);
    await q('delete from app.chats where id in (select id from app.chats order by updated_at desc offset $1)', [CHATS]);
  } else await q('update app.chats set updated_at = now() where id = $1', [id]);
  await q("insert into app.chat_messages (chat_id, user_id, role, content, cards) values ($1, $2, 'user', $3, '[]')", [id, userId, question]);
  await q("insert into app.chat_messages (chat_id, user_id, role, content, cards) values ($1, $2, 'assistant', $3, $4)", [id, userId, said.slice(0, 6000), JSON.stringify(cards.slice(0, 8))]);
  return id;
});
export const count = (userId: string) => asPerson(userId, async q => (await q<{ ok: boolean }>('select app.count_question($1, $2) as ok', [MINE, EVERYONE])).rows[0]!.ok);
