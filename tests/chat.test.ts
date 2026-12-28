import { afterEach, describe, expect, test, vi } from 'vitest';
vi.mock('server-only', () => ({})); vi.mock('@/server/book', () => ({})); vi.mock('@/server/assistant', () => ({})); vi.mock('@/server/db', () => ({}));
import { CHAT_CONSENT, Gate, Known, TOOLS, calculateFor, figures, languageOf, recent, searchPast, systemPrompt } from '@/lib/chat';
import { TOPICS } from '@/lib/assistant';
import { Spent, reply, type Piece, type World } from '@/server/chat';

const known = (...x: string[]) => new Known(2026).add(...x);
describe('figures', () => {
  test('are read in Arabic and English, with their scale', () => { expect(figures('١٬٢٣٤٫٥ و 1.2 مليون و 50 ألف و 3k').map(x => x.v.toFixed())).toEqual(['1234.5', '1200000', '50000', '3000']); });
  test('pass only when the app or the person gave them, or they round one that was', () => {
    const k = known('{"value":"1,132,500 ج.م","r":"5,250.4"}', 'عندي ٧٠٠ جنيه');
    for (const s of ['صافي ثروتك 1,132,500 جنيه.', 'حوالي 1.13 مليون جنيه', 'الجرام 5,250', '700 جنيه', 'عندك 3 أصول', 'عيار 21', 'سنة 2026', 'أهلًا بيك', 'صافي ثروتك 1\u202f132\u202f500 ج.م', '**1,132,500**']) expect(k.covers(s), s).toBe(true);
    for (const s of ['صافي ثروتك 1,132,600 جنيه.', 'حوالي 1.2 مليون', 'كسبت 5%', 'كسبت 10 جنيه', '777', 'عندك مليون جنيه', '٩٩٩٩ جنيه', '3 million']) expect(k.covers(s), s).toBe(false);
  });
  test('a sentence with an unknown figure never comes out, whatever pieces it arrives in', () => {
    const g = new Gate(known('52,500')); let out = ''; for (const c of 'قيمته 52,500 ج.م. وهيوصل 90,000 قريب! تمام؟\n- 52,500\n- 61,000\nخلاص') out += g.push(c); out += g.end();
    expect(out).toContain('قيمته 52,500 ج.م. '); expect(out).toContain('تمام؟'); expect(out).toContain('خلاص'); expect(out).not.toMatch(/90,000|61,000/); expect(g.held).toHaveLength(2);
  });
  test('are worked out exactly', () => { expect([calculateFor(0.1, 'add', 0.2), calculateFor(1200000, 'divide', 12), calculateFor(1, 'divide', 0), calculateFor(25, 'percent', 200), calculateFor('1', 'add', 2), calculateFor(1, 'power', 2)]).toEqual(['0.3', '100000', null, '12.5', null, null]); });
});
describe('what the model is told', () => {
  test('every topic is explained, and the consent names the provider in both languages', () => { const s = systemPrompt({ lang: 'ar', reply: 'ar', today: '2026-12-27', memory: true, memories: ['بيجمّع لشقة'] }); for (const t of TOPICS) expect(s).toContain(t); expect(s).toContain('بيجمّع لشقة'); expect(systemPrompt({ lang: 'ar', reply: 'ar', today: '2026-12-27', memory: false, memories: [] })).toContain('turned off'); for (const c of CHAT_CONSENT) expect(c).toContain('Groq'); expect(TOOLS).toHaveLength(4); });
  test('to answer in the language of the question', () => { expect([languageOf('gold كام؟', 'en'), languageOf('What about gold?', 'ar'), languageOf('؟', 'ar'), languageOf('50?', 'en')]).toEqual(['ar', 'en', 'ar', 'en']); expect(systemPrompt({ lang: 'ar', reply: 'en', today: '2026-12-27', memory: true, memories: [] })).toContain('reply in English only'); });
  test('only the recent part of a conversation, with a date on older days', () => { const r = recent(Array.from({ length: 9 }, (_, i) => ({ role: 'user' as const, content: `${i}${'x'.repeat(900)}`, date: i < 8 ? '2026-11-20' : '2026-12-27' })), '2026-12-27'); expect(r).toHaveLength(6); expect(r[0]!.content).toMatch(/^\[2026-11-20\] 3x/); expect(r[5]!.content).toMatch(/^8x/); expect(r[5]!.content.length).toBeLessThan(510); });
  test('older conversations are found by loose Arabic words', () => { const m = (content: string) => ({ role: 'user' as const, content, date: '2026-11-01' }), list = [m('عايز أشتري شقة في التجمع'), m('سعر الدهب كام'), m('الشقه لازم تبقى قبل الصيف')]; expect(searchPast(list, 'الشقة').map(x => x.content)).toEqual([list[2]!.content, list[0]!.content]); expect(searchPast(list, 'سيارة')).toEqual([]); });
});

const line = (delta: object) => `data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`, call = (name: string, args: object, id = 'c1') => { const s = JSON.stringify(args); return line({ tool_calls: [{ index: 0, id, function: { name, arguments: s.slice(0, 5) } }] }) + line({ tool_calls: [{ index: 0, function: { arguments: s.slice(5) } }] }); };
describe('a reply', () => {
  const sent: { model: string; tool_choice?: string; messages: { role: string; content: string }[] }[] = [];
  const models = (...answers: (string | number)[]) => { sent.length = 0; vi.stubGlobal('fetch', async (_: string, o: { body: string }) => { sent.push(JSON.parse(o.body)); const a = answers.shift()!; return typeof a === 'number' ? new Response('{}', { status: a }) : new Response(`${a}data: [DONE]\n\n`); }); };
  const world = (x: Partial<World> = {}): World => ({ lang: 'en', today: '2026-12-27', said: [], memory: true, memories: [], lookUp: async asks => asks.map(() => ({ title: 'Net worth', big: '1,132,500 EGP', rows: [], href: '/' })), past: async () => [], remember: async () => true, ...x });
  const run = async (w: World, q = 'hello') => { const out: Piece[] = []; for await (const p of reply(w, q, new AbortController().signal)) out.push(p); return { out, text: out.map(p => ('text' in p ? p.text : '')).join('') }; };
  afterEach(() => vi.unstubAllGlobals());
  test('looks figures up, then speaks about them', async () => {
    models(call('look_up', { asks: [{ topic: 'net_worth' }] }), line({ content: 'You have 1,132,5' }) + line({ content: '00 EGP. It will be 2,000,000 soon.' }), line({ content: 'You have 1,132,500 EGP. It will be 3,000,000 soon.' })); const r = await run(world());
    expect(r.text).toContain('You have 1,132,500 EGP.'); expect(r.text).not.toMatch(/2,000,000|3,000,000/); expect(r.text).toContain('removed a sentence'); expect(r.out.some(p => 'cards' in p && p.cards[0]!.nature === 'recorded')).toBe(true); expect(sent[1]!.messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'c1' });
  });
  test('an answer that skipped the look-up is taken back and given again with real figures', async () => {
    models(line({ content: 'Hello. You have 5,555,555 EGP.' }), call('look_up', { asks: [{ topic: 'net_worth' }] }), line({ content: 'You have 1,132,500 EGP.' })); const r = await run(world()), at = r.out.findIndex(p => 'redo' in p);
    expect(at).toBeGreaterThan(0); expect(r.out.slice(at).map(p => ('text' in p ? p.text : '')).join('')).toBe('You have 1,132,500 EGP.'); expect(sent[1]!.messages.at(-1)!.content).toContain('5,555,555'); expect(sent.map(x => x.tool_choice)).toEqual(['auto', 'required', 'auto']);
  });
  test('moves to the next model when one is used up, and says so when all are', async () => { models(429, 500, line({ content: 'Hi.' })); expect((await run(world())).text).toBe('Hi.'); expect(new Set(sent.map(s => s.model)).size).toBe(3); models(429, 429, 429); await expect(run(world())).rejects.toBeInstanceOf(Spent); models(429, 500, 500); await expect(run(world())).rejects.not.toBeInstanceOf(Spent); });
  test('a tool call that breaks in the stream goes to the next model', async () => { models('data: {"error":{"message":"Failed to call a function"}}\n\n', line({ content: 'Hi.' })); expect((await run(world())).text).toBe('Hi.'); });
  test('an old figure from last month is not repeated as today’s', async () => { models(line({ content: 'You have 900,000 EGP.' }), line({ content: 'You have 900,000 EGP.' })); expect((await run(world({ said: [{ role: 'assistant', content: 'You have 900,000 EGP.', date: '2026-11-20' }] }))).text).not.toContain('900,000'); });
  test('remembers what the person said, and nothing when memory is off', async () => {
    const kept: string[] = [], remember = async (n: string) => { kept.push(n); return true; }; models(call('remember', { note: 'Saving for a flat' }), line({ content: 'Noted.' })); expect((await run(world({ remember }), 'I am saving for a flat')).out).toContainEqual({ noted: 'Saving for a flat' });
    models(call('remember', { note: 'x' }), line({ content: 'Ok.' })); await run(world({ remember, memory: false })); models(call('remember', { note: 'Has 555,000 EGP' }), line({ content: 'Ok.' })); await run(world({ remember })); expect(kept).toEqual(['Saving for a flat']);
  });
  test('arithmetic takes known figures only', async () => { models(call('calculate', { a: 12345, op: 'add', b: 1 }), line({ content: 'It is 12,346.' }), line({ content: 'It is 12,346.' })); expect((await run(world())).text).not.toContain('12,346'); models(call('calculate', { a: 1200, op: 'divide', b: 12 }), line({ content: 'That is 100 EGP.' })); expect((await run(world(), 'split 1200 over 12 months')).text).toBe('That is 100 EGP.'); });
  test('broken calls and silence still end in words', async () => { models(call('drop_tables', {}), ''); expect((await run(world())).text).toContain('could not answer'); });
});
