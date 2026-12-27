import 'server-only';
import { PROMPT, answer, readPlan, type Answer, type Ask, type Plan } from '@/lib/assistant';
import { openAlerts } from './alerts';
import { openBook } from './book';
import { asPerson } from './db';
import { loadGoals, loadZakat } from './records';

/** Questions a day for each person and for everyone, so that the free allowance (10,000 neurons, at most about 80 a question) is never used up. */
export const MINE = 20, EVERYONE = 100;
const MODEL = '@cf/openai/gpt-oss-120b';
/** Free typing needs a Cloudflare account; the ready questions work without one. */
export const canAsk = () => !!process.env.CLOUDFLARE_ACCOUNT_ID && !!process.env.CLOUDFLARE_AI_TOKEN;

export async function openAssistant() {
  const { person } = await openBook();
  const r = (await asPerson(person.id, q => q("select case when used_on = (now() at time zone 'UTC')::date then used else 0 end as used from app.assistant"))).rows[0];
  return { ready: canAsk(), agreed: !!r, left: Math.max(0, MINE - (r?.used ?? 0)) };
}

/** Sends the question, and nothing about who asked it. Null when the reply can't be used. */
export async function understand(question: string): Promise<Plan | null> {
  const base = process.env.CLOUDFLARE_API_URL ?? 'https://api.cloudflare.com/client/v4';
  const r = await fetch(`${base}/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`, {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(25000), headers: { authorization: `Bearer ${process.env.CLOUDFLARE_AI_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.AI_MODEL || MODEL, temperature: 0, max_tokens: 700, reasoning_effort: 'low', messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: question }] }),
  });
  if (!r.ok) throw new Error(`the model answered ${r.status}`);
  const text = ((await r.json()) as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]?.message?.content;
  return typeof text === 'string' ? readPlan(text) : null;
}

export async function answerAll(asks: Ask[]): Promise<Answer[]> {
  const { person, portfolio, totals, market, snapshots, plans, today, view, f } = await openBook();
  const [alerts, more] = await Promise.all([openAlerts(), asPerson(person.id, async q => ({ goals: await loadGoals(q, person.id), rules: await loadZakat(q, person.id) }))]);
  return asks.map(a => answer(a, { portfolio, totals, market, snapshots, plans, alerts, ...more, today, lang: view.lang, f }));
}
