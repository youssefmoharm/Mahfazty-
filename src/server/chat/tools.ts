import 'server-only';
import { readAsks } from '@/lib/assistant';
import { calculateFor, factsOf, natureOf, searchPast, type Card, type Known } from '@/lib/chat';
import type { Call } from './model';
import type { World } from './world';

/** What a tool may show the person while it works. */
export type Shown = { cards: Card[] } | { noted: string };
type Tool = (args: Record<string, unknown>, w: World, known: Known) => AsyncGenerator<Shown, string>;
const refused = (error: string) => JSON.stringify({ error });

/** What each tool in lib/chat does. Its answer goes back to the model, and every figure in it becomes one the model may write. */
const RUN: Record<string, Tool> = {
  async *look_up(a, w, known) {
    const asks = readAsks(a.asks); if (!asks.length) return refused('unknown topic');
    const cards = (await w.lookUp(asks)).map((x, i): Card => ({ ...x, nature: natureOf(asks[i]!.topic) })), facts = factsOf(cards);
    known.add(facts); yield { cards }; return facts;
  },
  async *calculate(a, _, known) {
    const r = known.covers(`${a.a} ; ${a.b}`) ? calculateFor(a.a, a.op, a.b) : null; if (r === null) return refused('use figures from look_up or from the person');
    known.add(r); return `{"result":${r}}`;
  },
  async *search_past(a, w, known) {
    const found = searchPast(await w.past(), String(a.words ?? '')); known.add(...found.map(m => `${m.date} ${m.content}`));
    return JSON.stringify({ history: found, warning: 'figures here are from those dates, not today' });
  },
  async *remember(a, w, known) {
    const note = typeof a.note === 'string' ? a.note.trim().slice(0, 300) : ''; if (!w.memory) return refused('memory is off');
    if (!note || !known.covers(note)) return refused('only what the person said');
    if (!(await w.remember(note))) return refused('memory is full');
    yield { noted: note }; return '{"saved":true}';
  },
};
/** Runs what the model asked for. A strange name or broken arguments get an answer too, so it can go on. */
export async function* use(c: Call, w: World, known: Known): AsyncGenerator<Shown, string> {
  let args: Record<string, unknown>; try { args = JSON.parse(c.args || '{}') ?? {}; } catch { return refused('not understood'); }
  return Object.hasOwn(RUN, c.name) ? yield* RUN[c.name]!(args, w, known) : refused('no such tool');
}
