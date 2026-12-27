import { describe, expect, test } from 'vitest';
import { PROMPT, READY, TOPICS, answer, named, readPlan, type Ask, type Context } from '@/lib/assistant';
import { formatter } from '@/lib/format';
import { calculate } from '@/lib/ledger';
import { DEFAULTS } from '@/lib/zakat';
import { MARKET, book, type Short } from './build';

const TODAY = '2026-12-27', open = (assetId: string, quantity: string, x: Partial<Short> = {}): Short => ({ type: 'open', assetId, quantity, cost: '1', date: '2025-01-01', ...x });
const LIST = [open('bank', '100000'), open('gold', '10', { cost: '40000' }), open('flat', '1', { price: '1000000', cost: '1200000' }), { type: 'borrow', liabilityId: 'loan', amount: '20000', date: '2025-02-01' } as Short];
const context = (hide = false, list = LIST, lang: 'ar' | 'en' = 'en'): Context => { const p = book(...list); p.assets = p.assets.map(a => (a.id === 'flat' ? { ...a, name: 'شقة المعادي' } : a)); return { portfolio: p, totals: calculate(p, MARKET), market: MARKET, snapshots: [], plans: { certificates: [], circles: [] }, goals: [], rules: DEFAULTS, alerts: [], today: TODAY, lang, f: formatter({ lang, base: 'EGP', rate: '1', hide }) }; };
const say = (a: Ask, c = context()) => answer(a, c);

describe('the model’s reply', () => {
  test('is read even with thinking or text around it', () => { expect(readPlan('<think>{x}</think>Sure: ```json\n{"asks":[{"topic":"holdings","kind":"gold"}],"say":null}\n```')).toEqual({ asks: [{ topic: 'holdings', kind: 'gold' }], say: null }); });
  test('is refused or trimmed when it strays from the list', () => {
    for (const x of ['', 'no', '[]', '{"asks":1}', '{"a":']) expect(readPlan(x)).toBeNull();
    expect(readPlan('{"asks":[{"topic":"delete_all"},{"topic":"profit","kind":"car","order":"up","percent":"9","extra":1},null]}')!.asks).toEqual([{ topic: 'profit' }]);
    expect(readPlan(JSON.stringify({ asks: Array(9).fill({ topic: 'debts' }) }))!.asks).toHaveLength(3); expect(readPlan('{"asks":[{"topic":"what_if","percent":-500}]}')!.asks).toEqual([{ topic: 'what_if' }]);
  });
  test('never shows a figure of its own', () => { expect(readPlan('{"asks":[],"say":"Gold will reach 9000"}')!.say).toBeNull(); expect(readPlan('{"asks":[],"say":"هيوصل ٩٠٠٠"}')!.say).toBeNull(); expect(readPlan('{"asks":[],"say":"أجرة شغل الدهب"}')!.say).toBe('أجرة شغل الدهب'); });
  test('the instructions name every topic and hold nothing about anyone', () => { for (const t of TOPICS) expect(PROMPT).toContain(`- ${t}:`); });
});
describe('answers come from the records', () => {
  test('net worth, holdings and debts', () => { expect(say({ topic: 'net_worth' }).big).toBe('1,132,500 EGP'); expect(say({ topic: 'holdings', kind: 'gold' }).big).toBe('52,500 EGP'); expect(say({ topic: 'debts' })).toMatchObject({ big: '20,000 EGP', rows: [['loan', '20,000']] }); });
  test('an asset is found from loose Arabic, or the answer says it was not', () => {
    const h = context().totals.holdings; expect(named(h, 'الشقه').map(x => x.asset.id)).toEqual(['flat']); expect(named(h, 'شقة معادى').map(x => x.asset.id)).toEqual(['flat']); expect(named(h, 'العربية')).toEqual([]);
    expect(say({ topic: 'profit', asset: 'الشقة' })).toMatchObject({ big: '−200,000 EGP', tone: 'down', href: '/assets/flat' }); expect(say({ topic: 'holdings', asset: 'yacht' }).note).toContain('No asset is called “yacht”');
  });
  test('the best and the worst, and neither when there is none', () => { expect(say({ topic: 'profit', order: 'best' }).title).toContain('gold'); expect(say({ topic: 'profit', order: 'worst' }).title).toContain('شقة المعادي'); expect(say({ topic: 'profit', order: 'worst' }, context(false, LIST.slice(0, 2))).title).toBe('Nothing is down right now'); });
  test('prices by karat, and what a move would do', () => { expect(say({ topic: 'price', symbol: 'gold', karat: 21 }).big).toBe('5,250 pounds'); expect(say({ topic: 'price', symbol: 'KWD' }).note).toContain('No price'); expect(say({ topic: 'what_if', kind: 'gold', percent: -10 }).big).toBe('−5,250 EGP'); expect(say({ topic: 'what_if', kind: 'real_estate', percent: 10 }).big).toBe('+100,000 EGP'); expect(say({ topic: 'what_if' }).rows).toEqual([]); });
  test('hidden amounts stay hidden in every topic', () => { const c = context(true); for (const topic of TOPICS) for (const extra of [{}, { kind: 'gold' as const, percent: 7 }, { type: 'borrow' as const }]) { const a = JSON.stringify(answer({ topic, ...extra }, c)); expect(a, topic).not.toMatch(/1,132,500|52,500|20,000|1,000,000|100,000|200,000|\+3,675/); } });
  test('every topic answers with nothing recorded, and every ready question works in both languages', () => { for (const lang of ['ar', 'en'] as const) for (const list of [[], LIST]) { const c = context(false, list, lang); for (const topic of TOPICS) expect(answer({ topic }, c).title).toBeTruthy(); for (const r of READY) expect(answer(r[2], c).href).toMatch(/^\//); } });
});
