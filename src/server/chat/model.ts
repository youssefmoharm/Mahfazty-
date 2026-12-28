import 'server-only';
import { TOOLS } from '@/lib/chat';
import { MODELS, Spent, complete } from '../ai/groq';

export interface Call { id: string; name: string; args: string }
export interface Wire { role: string; content: string | null; tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[]; tool_call_id?: string }
/** What a reply needs from a model: words and tool calls, as they come. `state` remembers which model is answering. */
export type Model = (messages: Wire[], tools: 'auto' | 'required' | null, state: { model: number }, signal: AbortSignal) => AsyncGenerator<{ text: string } | { calls: Call[] }>;

/** One request, streamed. Moves to the next model when one is busy or used up, as long as nothing has been shown yet. */
export const ask: Model = async function* (messages, tools, state, signal) {
  let spent = true, last = '';
  models: for (; state.model < MODELS.length; state.model++) {
    const model = MODELS[state.model]!, r = await complete(model, { messages, stream: true, temperature: 0.3, max_completion_tokens: 900, ...(tools ? { tools: TOOLS, tool_choice: tools } : {}) }, AbortSignal.any([signal, AbortSignal.timeout(40000)]))
      .catch(e => { if (signal.aborted) throw e; last = 'no connection'; return null; });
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
  if (spent && MODELS.length) throw new Spent();
  throw new Error(last || 'no model answered');
};
