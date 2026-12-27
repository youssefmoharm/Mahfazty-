// Temporary: tries the assistant with made-up records only, to read real answers before release. Removed once checked.
import { createHash } from 'node:crypto';
import { answer, type Context } from '@/lib/assistant';
import type { Said } from '@/lib/chat';
import { formatter } from '@/lib/format';
import { calculate } from '@/lib/ledger';
import { DEFAULTS } from '@/lib/zakat';
import { reply, type World } from '@/server/chat';
import { MARKET, book, type Short } from '../../../../tests/build';

export const maxDuration = 60;
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  if (createHash('sha256').update(p.get('t') ?? '').digest('hex') !== '7fea207cfbf664c216d41adbfa829e4ba3ce69772ff8ff371935d9a1786592c7') return new Response(null, { status: 404 });
  const today = '2026-12-27', lang = p.get('lang') === 'en' ? 'en' : 'ar', open = (assetId: string, quantity: string, x: Partial<Short> = {}): Short => ({ type: 'open', assetId, quantity, cost: '1', date: '2025-01-01', ...x });
  const portfolio = book(open('bank', '100000'), open('usd', '1000', { cost: '48000' }), open('gold', '10', { cost: '40000' }), open('flat', '1', { price: '1000000', cost: '1200000' }), { type: 'borrow', liabilityId: 'loan', amount: '20000', date: '2025-02-01' });
  const names: Record<string, string> = { bank: 'حساب البنك', usd: 'دولار', gold: 'غويشة', flat: 'شقة المعادي' }; portfolio.assets = portfolio.assets.map(a => ({ ...a, name: names[a.id] ?? a.name })); portfolio.liabilities = portfolio.liabilities.map(l => (l.id === 'loan' ? { ...l, name: 'قرض العربية' } : l));
  const c: Context = { portfolio, totals: calculate(portfolio, MARKET), market: MARKET, snapshots: [], plans: { certificates: [], circles: [] }, goals: [], rules: DEFAULTS, alerts: [], today, lang, f: formatter({ lang, base: 'EGP', rate: '1', hide: false }) };
  const memories = p.getAll('mem'), old: Said[] = p.getAll('past').map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content, date: '2026-11-20' })), said: Said[] = [], out: unknown[] = [];
  const w = (): World => ({ lang, today, said, memory: p.get('memory') !== 'off', memories, lookUp: async asks => asks.map(a => answer(a, c)), past: async () => old, remember: async n => { memories.push(n); return true; } });
  for (const q of p.getAll('q')) {
    const t = Date.now(); let text = ''; const cards: string[] = [], noted: string[] = [], redone: string[] = [];
    try { for await (const x of reply(w(), q, request.signal)) { if ('redo' in x) { redone.push(text); text = ''; } if ('text' in x) text += x.text; if ('cards' in x) cards.push(...x.cards.map(k => `${k.title} | ${k.big}`)); if ('noted' in x) noted.push(x.noted); } } catch (e) { text += ` [${e instanceof Error ? e.message : 'failed'}]`; }
    out.push({ q, text, cards, noted, redone, ms: Date.now() - t }); said.push({ role: 'user', content: q, date: today }, { role: 'assistant', content: text, date: today });
  }
  return Response.json(out);
}
