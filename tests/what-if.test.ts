import { expect, test } from 'vitest';
import { D, calculate } from '@/lib/ledger';
import { propertyState } from '@/lib/property';
import { STILL, imagine, partsOf, sale } from '@/lib/what-if';
import { MARKET, book, type Short } from './build';

const open = (assetId: string, quantity: string, x: Partial<Short> = {}): Short => ({ type: 'open', assetId, quantity, cost: '1', date: '2025-01-01', ...x }), n = (x: string | number) => new D(x);
test('moves change only what they touch, and debts move with their currency', () => {
  const p = book(open('bank', '100000'), open('usd', '1000', { cost: '48000' }), open('gold', '10', { cost: '40000' }), open('flat', '1', { price: '1000000', cost: '1200000' }), { type: 'borrow', liabilityId: 'usdloan', amount: '100', currency: 'USD', rate: '50' }), t = calculate(p, MARKET), parts = partsOf(t, p, MARKET), run = (m: object) => imagine(parts, { ...STILL, ...m });
  expect(run({}).after.toFixed()).toBe(t.netWorth.toFixed()); expect(run({}).changes).toEqual([]); expect(run({ gold: -10 }).changes.map(([k, x]) => [k, x.toFixed()])).toEqual([['gold', '-5250']]);
  // 52,500 of gold and 50,000 of dollars rise, and 5,000 owed in dollars costs more.
  expect(Object.fromEntries(run({ dollar: 20 }).changes.map(([k, x]) => [k, x.toFixed()]))).toEqual({ dollar: '9000', gold: '10500' }); expect(Object.fromEntries(run({ dollar: 20, linked: false }).changes.map(([k, x]) => [k, x.toFixed()]))).toEqual({ dollar: '9000' });
  expect(run({ gold: 10, dollar: 10 }).changes.find(c => c[0] === 'gold')![1].toFixed()).toBe('11025'); expect(run({ property: 50, monthly: '5000', months: 24 }).after.minus(t.netWorth).toFixed()).toBe('620000');
});
test('selling gold: the cut, the gain, and the price that brings the money back', () => {
  const x = { grams: n(10), price: n(5250), costPerGram: n(5500) }, a = sale(x, { kind: 'percent', amount: n(2) })!, b = sale(x, { kind: 'gram', amount: n(50) })!;
  expect([a.gets, a.cut, a.gain!].map(String)).toEqual(['51450', '1050', '-3550']); expect(sale({ ...x, price: a.even! }, { kind: 'percent', amount: n(2) })!.gain!.toDecimalPlaces(6).isZero()).toBe(true);
  expect([b.gets, b.even!].map(String)).toEqual(['52000', '5550']); expect(b.away!.toFixed(2)).toBe('5.71'); expect(sale({ ...x, costPerGram: null }, { kind: 'gram', amount: n(0) })).toMatchObject({ gain: null, even: null });
  for (const bad of [n(100), n(-1)]) expect(sale(x, { kind: 'percent', amount: bad })).toBeNull(); expect(sale({ ...x, grams: n(0) }, { kind: 'gram', amount: n(0) })).toBeNull();
});
test('a property’s real return needs a whole year of rent, and leaves its price out', () => {
  const rent = (date: string): Short => ({ type: 'dividend', assetId: 'flat', amount: '5000', date }), flat = open('flat', '1', { price: '1000000', cost: '800000' }), state = (...l: Short[]) => { const p = book(flat, ...l); return propertyState(calculate(p, MARKET).holdings.find(h => h.asset.id === 'flat')!, p, { assetId: 'flat', rent: '6000', every: 1, increase: '0', startsOn: '2026-01-01', endsOn: null, createdOn: '2026-12-01' }, '2026-12-27'); };
  const months = Array.from({ length: 12 }, (_, i) => rent(`2026-${String(i + 1).padStart(2, '0')}-01`)), s = state(...months, { type: 'fee', assetId: 'flat', amount: '10000', date: '2026-06-01' }, rent('2025-06-01'));
  expect([s.rent, s.costs, s.net, s.onValue!, s.onCost!].map(String)).toEqual(['60000', '10000', '50000', '5', '6.25']); expect(s.whole).toBe(true); expect(s.ahead!.toFixed(1)).toBe('6.2'); expect(state(rent('2026-11-01')).whole).toBe(false); expect(state().whole).toBe(false);
});
