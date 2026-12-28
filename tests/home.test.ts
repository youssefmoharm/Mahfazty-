import { describe, expect, test } from 'vitest';
import { demoMarket, demoPortfolio, weekAgo } from '@/lib/demo';
import { readDraft } from '@/lib/feedback';
import { formatter, type View } from '@/lib/format';
import { START, columns, readHome, rowsToFill, writeHome } from '@/lib/home';
import { shiftDay } from '@/lib/i18n';
import { calculate, changeSince, snapshot } from '@/lib/ledger';
import type { Snapshot } from '@/lib/types';
import { weekBetween, weekText, weeks } from '@/lib/week';
import { whyAssets, whyChange, whyDebts, whyEver, whyGain, whyHeld, whyOwed, whySold, whyValue, whyWorth, type Why } from '@/lib/why';
import { MARKET, book } from './build';

const view = (x: Partial<View> = {}): View => ({ lang: 'en', base: 'EGP', rate: '1', hide: false, ...x }), plain = (s: string) => s.replace(/[\u2066-\u2069]/g, '');

describe('the home page', () => {
  test('an arrangement comes back as it was saved', () => {
    const mine = [...START].reverse().map((s, i) => ({ ...s, on: i % 2 === 0 })); expect(readHome(writeHome(mine))).toEqual(mine); expect(readHome(JSON.parse(JSON.stringify(writeHome(mine))))).toEqual(mine);
  });
  test('nothing saved, or nonsense, gives the usual page', () => { for (const x of [null, undefined, 'x', 7, [], {}, { order: 'week' }, { order: ['nope'] }]) expect(readHome(x)).toEqual(START); });
  test('repeated and unknown cards are dropped, and cards the app gained since come last', () => {
    const r = readHome({ order: ['split', 'week', 'split', 'gone', 3], off: ['week', 'gone'] }); expect(r.slice(0, 2)).toEqual([{ key: 'split', on: true }, { key: 'week', on: false }]); expect(r).toHaveLength(START.length); expect(new Set(r.map(s => s.key)).size).toBe(START.length);
  });
  test('every card shown lands in exactly one column, and neither column is left empty', () => {
    const all = START.map(s => ({ ...s, on: true })); expect(columns(all).flat().map(c => c.at).sort((a, b) => a - b)).toEqual(all.map((_, i) => i));
    const wide = columns(START.map(s => ({ ...s, on: ['week', 'profit', 'recent'].includes(s.key) }))); expect(wide.map(c => c.length)).toEqual([2, 1]); expect(columns(START.map(s => ({ ...s, on: false }))).flat()).toEqual([]);
  });
});

test('recent transactions fill the wide column, within limits', () => { expect(rowsToFill([['week', 'recent'], []], 0)).toBe(4); expect(rowsToFill([['week', 'recent'], ['next', 'alerts', 'split']], 3)).toBeGreaterThan(4); expect(rowsToFill([['recent'], ['next', 'alerts', 'split', 'prices', 'goals', 'soon']], 8)).toBe(8); });

describe('the weekly summary', () => {
  const p = book({ type: 'open', assetId: 'gold', quantity: '100', cost: '400000', date: '2026-01-01', price: '5000' }, { type: 'open', assetId: 'bank', quantity: '100000', date: '2026-01-01', price: '1' }, { type: 'deposit', assetId: 'bank', amount: '7000', date: '2026-12-25' });
  const then = snapshot(p, { ...MARKET, gold: { ...MARKET.gold!, price: '5800' } }, '2026-12-20'), now = snapshot(p, MARKET, '2026-12-27');
  test('own money is kept apart from what the market did', () => {
    const w = weekBetween(then, now); expect([w.total, w.added, w.rest].map(x => x.toFixed())).toEqual(['24500', '7000', '17500']); expect(w.movers).toHaveLength(1); expect(w.movers[0]!.category).toBe('gold'); expect(w.movers[0]!.gain.toFixed()).toBe('17500'); expect(w.young).toBe(false);
  });
  test('it says so in sentences, with the price behind it', () => {
    const s = weekText(weekBetween(then, now), p, formatter(view())).map(plain); expect(s).toEqual(['Your net worth grew by 24,500 EGP (4.0%) since Dec 20, 2026, to 632,000 EGP.', 'You added 7,000 EGP, and prices and income added 17,500 EGP.', 'What gained most: gold, by 17,500 EGP, because a gram of 24K gold went from 5,800 to 6,000 pounds (+3.4%).']);
    const ar = weekText(weekBetween(now, { ...then, date: '2027-01-03', contributed: now.contributed }), p, formatter(view({ lang: 'ar' }))).join(' '); expect(ar).toContain('قلّت'); expect(ar).toContain('أكتر حاجة خسّرتك: ذهب'); expect(ar).not.toMatch(/[A-Za-z]/);
  });
  test('hidden amounts stay hidden', () => { const s = weekText(weekBetween(then, now), p, formatter(view({ hide: true }))).join(' '); for (const n of ['24,500', '632,000', '17,500', '7,000', '4.0%']) expect(s).not.toContain(n); expect(s).toContain('••••'); });
  test('a price that moved the other way is not given as the reason', () => {
    const odd = weekBetween({ ...then, prices: { ...then.prices, gold: '6100' } }, now); expect(weekText(odd, p, formatter(view())).at(-1)).not.toContain('because');
  });
  test('weeks go back one at a time and skip days that left something out', () => {
    const day = (date: string, worth: string, missing: string[] = []): Snapshot => ({ ...then, date, netWorth: worth, missing }), list = Array.from({ length: 30 }, (_, i) => day(shiftDay('2026-12-26', -i), String(600000 - i * 100), i === 6 ? ['x'] : []));
    const w = weeks(list, now); expect(w.map(x => x.from.date)).toEqual(['2026-12-19', '2026-12-12', '2026-12-05', '2026-11-28']); expect(w[1]!.to.date).toBe('2026-12-19');
    expect(weeks(list, { ...now, missing: ['x'] })).toEqual([]); expect(weeks([], now)).toEqual([]); const young = weeks([day('2026-12-25', '600000')], now); expect(young).toHaveLength(1); expect(young[0]!.young).toBe(true);
  });
});

describe('how each figure was calculated', () => {
  const p = book({ type: 'open', assetId: 'gold', quantity: '10', cost: '40000', price: '5000', date: '2026-01-01' }, { type: 'sell', assetId: 'gold', quantity: '4', amount: '22000', accountId: 'bank', date: '2026-06-01' }, { type: 'open', assetId: 'usd', quantity: '100', cost: '4800', price: '48', date: '2026-01-01' }, { type: 'open', assetId: 'shares', quantity: '10', cost: '900', price: '100', date: '2026-01-01' }, { type: 'borrow', liabilityId: 'loan', amount: '5000' }, { type: 'repay', liabilityId: 'loan', amount: '1000', accountId: 'bank' });
  const totals = calculate(p, MARKET), facts = (x: Partial<View> = {}) => ({ totals, portfolio: p, market: MARKET, f: formatter(view(x)) }), number = (s: string) => Number(s.replace('−', '-').replace(/[^\d.-]/g, '')), adds = (w: Why) => { const n = w.sum.map(([, v]) => number(v)); expect(n.slice(0, -1).reduce((a, b) => a + b, 0), w.title).toBe(n.at(-1)); };
  const gold = totals.holdings.find(h => h.asset.id === 'gold')!;
  test('each sum adds up to the figure shown', () => { const f = facts(); for (const w of [whyWorth(f), whyAssets(f), whyDebts(f), whyHeld(f), whySold(f), whyGain(f, gold), whyOwed(f, 'loan'), whyEver(f, gold, gold.gain!.plus(gold.position.realised))]) adds(w); expect(whyWorth(f).sum.at(-1)![1]).toBe(f.f.whole(totals.netWorth)); });
  test('it names the prices used, their source and time, and the ones entered by hand', () => {
    const w = whyWorth(facts()); expect(w.prices.map(x => [x.name, x.price, x.source])).toEqual([['US dollar', '50 EGP', 'test'], ['Gold, a pure gram', '6,000 EGP', 'test']]); expect(w.prices[1]!.when).toContain('Dec 27, 2026'); expect(w.notes).toEqual(['One asset uses a price you entered on Jan 1, 2026.']);
    expect(whyWorth(facts({ base: 'EUR', rate: '54.2' })).prices.map(x => x.name)).toContain('Euro');
    const v = whyValue(facts(), gold); expect(v.sum).toEqual([['Quantity', '6 g'], ['Purity', '875 / 1000'], ['Price of one', '5,250 EGP'], ['Value', '31,500 EGP']]);
  });
  test('a change splits into own money and the market', () => { const s = snapshot(p, { ...MARKET, gold: { ...MARKET.gold!, price: '5900' } }, '2026-12-20'), c = changeSince(s, totals), w = whyChange(facts(), ['آخر أسبوع', 'Past week'], c, s), n = w.sum.map(([, v]) => number(v)); expect(n[0]! - n[1]!).toBe(n[4]); expect(n[2]! + n[3]!).toBe(n[4]); });
  test('hidden amounts are not in any explanation', () => { const f = facts({ hide: true }), text = JSON.stringify([whyWorth(f), whyAssets(f), whyDebts(f), whyHeld(f), whySold(f), whyValue(f, gold), whyGain(f, gold), whyOwed(f, 'loan')]); for (const n of ['31,500', '24,000', '6 g', '5,000', '4,000']) expect(text).not.toContain(n); });
});

test('the demo portfolio holds together, in both languages', () => {
  for (const lang of ['ar', 'en'] as const) {
    const p = demoPortfolio('2026-12-27', lang), m = demoMarket('2026-12-27', lang), all = calculate(p, m); expect(all.ledger.problems).toEqual([]); expect(all.missing).toEqual([]); expect(all.netWorth.gt(0)).toBe(true);
    const w = weekBetween(snapshot(p, weekAgo(m), '2026-12-20'), snapshot(p, m, '2026-12-27')); expect(w.added.toFixed()).toBe('8000'); const text = weekText(w, p, formatter(view({ lang }))); expect(text).toHaveLength(4); expect(/[\u0600-\u06ff]/.test(text.join(''))).toBe(lang === 'ar');
  }
});
test('a report says what happened and where, and never which record', () => {
  expect(readDraft({ kind: 'problem', message: '  it broke ', page: '/assets/0f8fad5b-d9cb-469f-a165-70867728950e/edit?x=1#y' })).toEqual({ kind: 'problem', message: 'it broke', page: '/assets/…/edit' });
  for (const x of [{ kind: 'x', message: 'hello' }, { kind: 'idea', message: ' a ' }, { kind: 'constructor', message: 'hello' }, {}]) expect(readDraft(x)).toBeNull(); expect(readDraft({ kind: 'idea', message: 'a'.repeat(5000), page: '/' })!.message).toHaveLength(2000);
});
