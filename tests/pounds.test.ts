import { describe, expect, test } from 'vitest';
import { isFresh } from '@/lib/alerts';
import { prepareTx, valuesOf } from '@/lib/entry';
import { calculate, changeSince, snapshot } from '@/lib/ledger';
import type { Asset, Market } from '@/lib/types';
import { ASSETS, book, type Short } from './build';

// An Egyptian household, worked out by hand first. The figures below are sums anyone can redo on paper, not what the code printed.
const at = (price: string) => ({ price, source: 'MetalCharts', observedAt: '2026-12-31T08:00:00Z' });
const PRICES: Market = { gold: at('6857.14'), silver: at('98.55'), USD: at('47.85'), SAR: at('12.7567'), KWD: at('155.43') };
const kwd: Asset = { ...ASSETS[0]!, id: 'kwd', name: 'kwd', currency: 'KWD' };
const run = (list: Short[], market = PRICES) => { const p = { ...book(...list), assets: [...ASSETS, kwd] }; return { p, r: calculate(p, market) }; };
const f = (x: { toFixed(n: number): string } | null) => x && x.toFixed(2);
const of = (r: ReturnType<typeof run>['r'], id: string) => r.holdings.find(h => h.asset.id === id)!;

const HOME: Short[] = [
  { type: 'open', assetId: 'bank', quantity: '185430.75', price: '1' },
  { type: 'open', assetId: 'gold', quantity: '37.35', price: '5900', cost: '198500' },
  { type: 'open', assetId: 'usd', quantity: '1250.50', price: '1', cost: '61274.50' },
  { type: 'open', assetId: 'flat', quantity: '0.5', price: '4200000', cost: '1500000' },
  { type: 'open', assetId: 'shares', quantity: '1200', price: '83.17', cost: '90000' },
  { type: 'borrow', liabilityId: 'loan', amount: '312500' },
];

describe('a household in pounds', () => {
  test('adds up to the piastre', () => {
    const { r } = run(HOME);
    // 6,857.14 × 0.875 = 5,999.9975, so 6,000.00 a gram; × 37.35 g.
    expect(f(of(r, 'gold').value)).toBe('224100.00');
    expect(f(of(r, 'usd').value)).toBe('59836.43'); // 1,250.50 × 47.85 = 59,836.425
    expect(f(of(r, 'shares').value)).toBe('99804.00');
    expect(f(r.totalAssets)).toBe('2669171.18'); // 185,430.75 + 224,100 + 59,836.43 + 2,100,000 + 99,804
    expect([f(r.totalLiabilities), f(r.netWorth)]).toEqual(['312500.00', '2356671.18']);
  });
  test('half a flat counts as half once, in its value, its gain and its category', () => {
    const { r } = run(HOME), flat = of(r, 'flat');
    expect([f(flat.value), f(flat.gain), f(r.byCategory.get('real_estate')!)]).toEqual(['2100000.00', '600000.00', '2100000.00']);
  });
  test('changing the share of a flat changes the value by that share only', () => {
    const { p } = run(HOME), old = p.transactions.find(x => x.assetId === 'flat')!;
    const next = prepareTx({ ...valuesOf(old, p), quantity: '25' }, { tx: old.id, liability: '' }, { portfolio: p, market: PRICES, today: '2026-12-31', lang: 'en' }, old);
    const typed = next.errors.quantity ? null : next.after;
    expect(typed && f(typed.byCategory.get('real_estate')!)).toBe('1050000.00');
  });
  test('gain is what it is worth less what it cost, and shows a loss as a loss', () => {
    const { r } = run(HOME);
    expect([f(of(r, 'gold').gain), f(of(r, 'usd').gain), f(of(r, 'shares').gain)]).toEqual(['25600.00', '-1438.07', '9804.00']);
    expect(f(r.unrealised)).toBe('633965.93'); // cash in pounds has no gain
  });
  test('three-decimal dinars convert without drifting', () => {
    const { r } = run([{ type: 'deposit', assetId: 'kwd', amount: '333.335', currency: 'KWD', rate: '155' }]);
    expect(f(of(r, 'kwd').value)).toBe('51810.26'); // 333.335 × 155.43 = 51,810.25905
  });
});

describe('installments', () => {
  const pay = (n: number): Short[] => Array.from({ length: n }, () => ({ type: 'repay', liabilityId: 'loan', amount: '8680.55', fee: '1953.12', accountId: 'bank' }));
  test('part payments bring the debt down, and only the interest lowers net worth', () => {
    const before = run(HOME).r, { r } = run([...HOME, ...pay(3)]);
    expect(f(r.ledger.debts.get('loan')!.balance)).toBe('286458.35'); // 312,500 − 3 × 8,680.55
    expect(f(of(r, 'bank').value)).toBe('153529.74'); // 185,430.75 − 3 × 10,633.67
    expect(f(before.netWorth.minus(r.netWorth))).toBe('5859.36'); // 3 × 1,953.12
  });
  test('the last payment leaves nothing owed, not a stray piastre', () => {
    const { r } = run([{ type: 'borrow', liabilityId: 'loan', amount: '10000' }, ...['3333.33', '3333.33', '3333.34'].map((amount): Short => ({ type: 'repay', liabilityId: 'loan', amount }))]);
    expect([r.ledger.debts.get('loan')!.balance.isZero(), f(r.totalLiabilities), r.ledger.problems]).toEqual([true, '0.00', []]);
  });
  test('paying more than is left is refused', () => {
    const { p } = run(HOME), r = prepareTx({ type: 'repay', liabilityId: 'loan', amount: '312500.01', date: '2026-12-31', currency: 'EGP' }, { tx: 'x', liability: '' }, { portfolio: p, market: PRICES, today: '2026-12-31', lang: 'en' });
    expect(Object.keys(r.errors).length).toBeGreaterThan(0);
  });
});

describe('when a price is missing or old', () => {
  test('a dollar debt with no rate is named as missing, not counted as nothing in silence', () => {
    const { r } = run([...HOME, { type: 'borrow', liabilityId: 'usdloan', amount: '1000', currency: 'USD', rate: '47.85' }], { gold: PRICES.gold! });
    expect(r.missing.map(m => m.id).sort()).toEqual(['usd', 'usdloan']);
    expect(f(r.netWorth)).toBe('2296834.75'); // the household without its dollars
  });
  test('an old gold price still counts, and is known to be old', () => {
    const now = Date.parse('2026-12-31T20:00:00Z');
    expect([isFresh(PRICES.gold!, now), isFresh(PRICES.gold!, Date.parse('2026-12-31T10:00:00Z'))]).toEqual([false, true]);
  });
});

test('a stored day keeps its figures when prices move, and the change splits into money and market', () => {
  const { p } = run(HOME), day = snapshot(p, PRICES, '2026-12-30'), kept = structuredClone(day), later: Market = { ...PRICES, gold: at('7000') };
  p.transactions.push(...book({ type: 'deposit', assetId: 'bank', amount: '15000', date: '2026-12-31' }).transactions);
  const c = changeSince(day, calculate(p, later));
  expect(day).toEqual(kept);
  expect([f(c.total), f(c.added), f(c.rest)]).toEqual(['19668.75', '15000.00', '4668.75']); // 37.35 g × (6,125 − 6,000)
  expect(f(c.percent)).toBe('0.83');
});
