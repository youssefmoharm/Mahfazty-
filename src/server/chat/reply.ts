import 'server-only';
import { Gate, Known, languageOf, recent, redoNote, systemPrompt } from '@/lib/chat';
import { tr } from '@/lib/i18n';
import { ask, type Call, type Model, type Wire } from './model';
import { use, type Shown } from './tools';
import type { World } from './world';

/** `redo` takes back what this answer has said so far. */
export type Piece = { text: string } | { redo: true } | Shown;
/** Answers one message. The model sees the recent part of this conversation, what it remembers, and the figures it asks for. */
export async function* reply(w: World, question: string, signal: AbortSignal, model: Model = ask): AsyncGenerator<Piece> {
  const t = tr(w.lang), known = new Known(Number(w.today.slice(0, 4))).add(question, w.today, ...w.said.filter(m => m.role === 'user').map(m => m.content), ...w.memories);
  // Figures from today's part of the conversation still hold; older ones have to be looked up again.
  for (const m of w.said) if (m.role === 'assistant' && m.date === w.today) known.add(m.content);
  const messages: Wire[] = [{ role: 'system', content: systemPrompt({ ...w, reply: languageOf(question, w.lang) }) }, ...recent(w.said, w.today), { role: 'user', content: question }], pick = { model: 0 };
  let shown = false, held = 0, redone = false, tools: 'auto' | 'required' = 'auto';

  for (let round = 0; round < 5; round++) {
    const gate = new Gate(known), list: Call[] = []; let own = '';
    const show = (out: string): Piece[] => { shown ||= !!out.trim(); return out ? [{ text: out }] : []; };
    for await (const x of model(messages, round < 4 ? tools : null, pick, signal)) { if ('calls' in x) list.push(...x.calls); else { own += x.text; yield* show(gate.push(x.text)); } }
    yield* show(gate.end());
    if (!list.length && gate.held.length && !redone && round < 4) { redone = true; tools = 'required'; shown = false; held = 0; yield { redo: true }; messages.push({ role: 'assistant', content: own }, { role: 'system', content: redoNote(gate.held) }); continue; }
    tools = 'auto'; held += gate.held.length; if (!list.length) break;
    if (own.trim()) yield { text: '\n' };
    messages.push({ role: 'assistant', content: own || null, tool_calls: list.map(c => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.args || '{}' } })) });
    for (const c of list) messages.push({ role: 'tool', tool_call_id: c.id, content: yield* use(c, w, known) });
  }
  if (held) yield { text: `${shown ? '\n\n' : ''}${t(['(شلت جملة كان فيها رقم مش طالع من حساباتك.)', '(I removed a sentence with a figure that did not come from your records.)'])}` };
  else if (!shown) yield { text: t(['ماعرفتش أجاوب على دي. جرّب تسألها بطريقة تانية.', 'I could not answer that. Try asking it another way.']) };
}
