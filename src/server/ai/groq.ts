import 'server-only';
// The one place that knows the provider's address, key and models. Chat and fast entry both ask through here.

/** Each has its own free allowance of about 100 requests and 200,000 tokens a day, so when one runs out the next takes over. */
export const MODELS = (process.env.AI_MODELS || 'openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b').split(',').map(m => m.trim()).filter(Boolean);
export const LISTENERS = ['whisper-large-v3', 'whisper-large-v3-turbo'];
export const hasModel = () => !!process.env.GROQ_API_KEY;
/** Every model has used up its free allowance. Any other failure is an ordinary error. */
export class Spent extends Error { constructor() { super('every model has used up its free allowance'); } }

const send = (path: string, body: BodyInit, signal: AbortSignal, headers: Record<string, string> = {}) => fetch(`${process.env.GROQ_API_URL ?? 'https://api.groq.com/openai/v1'}${path}`, { method: 'POST', cache: 'no-store', signal, headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}`, ...headers }, body });
/** How each family of models is told not to think aloud. */
const quiet = (model: string) => (model.includes('gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : { reasoning_effort: 'none' });
export const complete = (model: string, body: object, signal: AbortSignal) => send('/chat/completions', JSON.stringify({ model, ...body, ...quiet(model) }), signal, { 'content-type': 'application/json' });
export const transcribe = (form: FormData, signal: AbortSignal) => send('/audio/transcriptions', form, signal);

/** Tries each model until one gives something usable. */
export async function first<T>(models: string[], ask: (model: string) => Promise<Response>, read: (r: Response) => Promise<T | null>): Promise<T> {
  let spent = true, last = '';
  for (const model of models) {
    const r = await ask(model).catch(() => null);
    if (r?.ok) { const x = await read(r).catch(() => null); if (x) return x; spent = false; last = `${model} gave nothing usable`; continue; }
    await r?.body?.cancel(); last = r ? `${model} answered ${r.status}` : 'no connection'; if (r?.status !== 429) spent = false;
  }
  if (spent) throw new Spent();
  throw new Error(last);
}
