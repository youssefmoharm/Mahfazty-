import { describe, expect, test, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { cpiOf, lastYear, realReturn, realReturns, type CpiPoint } from '@/lib/inflation';
import { flows } from '@/lib/history';
import { D, calculate } from '@/lib/ledger';
import { readImf, readWorldBank } from '@/server/inflation';
import { MARKET, book } from './build';

const TODAY = '2026-12-27', wb = (y: number, value: string): CpiPoint => ({ source: 'World Bank', month: `${y}-07-01`, value }), year = [wb(2023, '100'), wb(2024, '200'), wb(2025, '400')];
const imf: CpiPoint[] = Array.from({ length: 24 }, (_, i) => ({ source: 'IMF', month: `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`, value: String(100 + i) }));
const text = (p: ReturnType<typeof book>) => Object.fromEntries([...flows(p)].map(([k, v]) => [k, v.map(m => `${m.date} ${m.amount.toFixed()}`)]));

describe('consumer prices', () => {
  test('yearly averages rise at a steady rate between two years, and stop at the last one', () => {
    const c = cpiOf(year)!; expect([c.monthly, c.last, c.now.toFixed()]).toEqual([false, '2025-07-01', '400']); expect(c.on('2024-07-01')!.toFixed()).toBe('200'); expect(c.on('2023-12-31')!.toNumber()).toBeCloseTo(141.42, 1); expect(c.on(TODAY)!.toFixed()).toBe('400'); expect(c.on('2023-06-30')).toBeNull(); expect(lastYear(c)!.toFixed()).toBe('100');
  });
  test('monthly figures are preferred once there are enough of them', () => { expect(cpiOf([...year, ...imf.slice(0, 12)])!.source).toBe('World Bank'); const c = cpiOf([...year, ...imf])!; expect([c.source, c.now.toFixed(), c.on('2025-03-20')!.toFixed()]).toEqual(['IMF', '123', '102']); expect(cpiOf([wb(2025, '1')])).toBeNull(); });
  test('reads the World Bank’s answer and nothing else', () => {
    const row = (date: string, value: number | null, c = 'EGY') => ({ countryiso3code: c, date, value });
    expect(readWorldBank([{ page: 1 }, [row('2025', 711.6), row('2026', null), row('2024', 5, 'USA'), row('2024Q1', 7)]])).toEqual([wb(2025, '711.600000')]); expect(readWorldBank([{ message: 'no' }])).toEqual([]); expect(readWorldBank(null)).toEqual([]);
  });
});
test('reads the IMF’s months by their place in its list', () => {
  const sheet = (series: object) => ({ data: { dataSets: [{ series }], structures: [{ dimensions: { observation: [{ values: [{ value: '2026-M09' }, { value: '2026-M10' }, { value: '2026-Q4' }] }] } }] } });
  expect(readImf(sheet({ '0:0': { observations: { 1: ['296.6', null], 0: ['294.5'], 2: ['5'] } } }))).toEqual([{ source: 'IMF', month: '2026-09-01', value: '294.500000' }, { source: 'IMF', month: '2026-10-01', value: '296.600000' }]);
  expect(readImf(sheet({}))).toEqual([]); expect(readImf(sheet({ a: {}, b: {} }))).toEqual([]); expect(readImf(null)).toEqual([]);
});
describe('money that went into each asset', () => {
  test('counts purchases on their day, and sales and income as money back', () => {
    expect(text(book({ type: 'buy', assetId: 'gold', quantity: '10', amount: '30000', date: '2024-07-01' }, { type: 'sell', assetId: 'gold', quantity: '5', amount: '20000', date: '2025-07-01' }))).toEqual({ gold: ['2024-07-01 30000', '2025-07-01 -20000'] });
    expect(text(book({ type: 'buy', assetId: 'shares', quantity: '10', amount: '1000', date: '2024-07-01' }, { type: 'dividend', assetId: 'shares', amount: '50', date: '2025-07-01' })).shares).toEqual(['2024-07-01 1000', '2025-07-01 -50']);
  });
  test('uses the purchase date, and leaves out pounds and unknown costs', () => {
    const p = book({ type: 'open', assetId: 'gold', quantity: '1', cost: '900', date: '2026-12-01' }, { type: 'open', assetId: 'bank', quantity: '5', cost: '5' }, { type: 'open', assetId: 'usd', quantity: '5', cost: null });
    p.assets = p.assets.map(a => (a.id === 'gold' ? { ...a, acquiredOn: '2024-07-01' } : a)); expect(text(p)).toEqual({ gold: ['2024-07-01 900'] });
  });
});
describe('real return', () => {
  const c = cpiOf(year)!, days = new Map([['2024-07-01', { gold: '3000', USD: '40' }]]) as never;
  test('compares with prices, gold and dollars over the same days', () => {
    const r = realReturn([{ date: '2024-07-01', amount: new D(1000) }], new D(1500), c, days, MARKET, TODAY)!;
    expect([r.nominal, r.needed, r.real, r.gold!, r.usd!].map(x => x.toFixed())).toEqual(['500', '2000', '-500', '2000', '1250']);
  });
  test('says nothing about money older than the figures, and skips a comparison without a price', () => {
    expect(realReturn([{ date: '2020-01-01', amount: new D(1) }], new D(1), c, days, MARKET, TODAY)).toBeNull();
    const r = realReturn([{ date: '2024-01-01', amount: new D(1) }], new D(1), c, days, MARKET, TODAY)!; expect([r.gold, r.usd]).toEqual([null, null]);
  });
  test('adds up the assets it can work out and names the rest', () => {
    const p = book({ type: 'buy', assetId: 'gold', quantity: '1', amount: '3000', date: '2024-07-01' }, { type: 'open', assetId: 'usd', quantity: '5', cost: null }, { type: 'open', assetId: 'bank', quantity: '1000', cost: '1000' }), r = realReturns(p, calculate(p, MARKET), c, days, MARKET, TODAY);
    expect(r.lines.map(l => l.id)).toEqual(['gold']); expect(r.left).toEqual(['usd']); expect(r.total!.real.toFixed()).toBe('-750'); expect(r.melted!.toFixed()).toBe('1000');
  });
});
