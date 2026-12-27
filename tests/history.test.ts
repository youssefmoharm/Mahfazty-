import { describe, expect, test } from 'vitest';
import { HEAVY, alertsOf, isFresh } from '@/lib/alerts';
import { daysOf, history } from '@/lib/history';
import { calculate } from '@/lib/ledger';
import { shiftDay } from '@/lib/i18n';
import type { DayPrices, Portfolio } from '@/lib/types';
import { agreeing, readHourly } from '@/server/prices';
import { MARKET, book, type Short } from './build';

const TODAY = '2026-12-27';
const days = (from: string, gold: (i: number) => number | null) => { const m = new Map<string, DayPrices['prices']>(); let i = 0; for (let d = from; d < TODAY; d = shiftDay(d, 1)) { const g = gold(i++); if (g !== null) m.set(d, { gold: String(g), USD: '50' }); } return m; };
const bought = (p: Portfolio, id: string, on: string): Portfolio => ({ ...p, assets: p.assets.map(a => (a.id === id ? { ...a, acquiredOn: on } : a)) });
const gold = (more: Short[] = []) => bought(book({ type: 'open', assetId: 'gold', date: '2026-12-25', quantity: '10', price: '5250', cost: '45000' }, ...more), 'gold', '2026-12-20');

describe('gain and loss over time', () => {
  test('starts on the day of purchase, uses that day’s prices, and ends at the same gain the app shows', () => {
    const p = gold(), h = history(p, days('2026-12-20', i => 5000 + i * 100), MARKET, TODAY), list = h.assets.get('gold')!;
    expect(list[0]).toMatchObject({ date: '2026-12-20', gap: false }); expect(list[0]!.profit.toFixed()).toBe('-1250');
    expect(list).toHaveLength(8); expect(list.some(x => x.gap)).toBe(false);
    expect(list.at(-1)!.profit.toFixed()).toBe(calculate(p, MARKET).unrealised.toFixed());
    expect(h.all.map(x => x.profit.toFixed())).toEqual(list.map(x => x.profit.toFixed()));
  });
  test('a day without a price is left out and marked, not filled in', () => {
    const h = history(gold(), days('2026-12-20', i => (i === 3 ? null : 5000)), MARKET, TODAY);
    for (const list of [h.assets.get('gold')!, h.all]) { expect(list.some(x => x.date === '2026-12-23')).toBe(false); expect(list.find(x => x.date === '2026-12-24')!.gap).toBe(true); expect(list.filter(x => x.gap)).toHaveLength(1); }
  });
  test('selling keeps the gain, and money added is never a gain', () => {
    const p = gold([{ type: 'buy', assetId: 'gold', date: '2026-12-26', quantity: '10', amount: '52500' }, { type: 'sell', assetId: 'gold', date: '2026-12-27', quantity: '20', amount: '105000' }]), list = history(p, days('2026-12-20', () => 6000), MARKET, TODAY).assets.get('gold')!;
    expect(list.map(x => x.profit.toFixed())).toEqual(Array(8).fill('7500')); expect(list.at(-1)!.value.toFixed()).toBe('0');
  });
  test('a price typed by hand only moves the chart on the days it was typed', () => {
    const p = bought(book({ type: 'open', assetId: 'flat', date: '2026-12-10', quantity: '1', price: '1200000', cost: '1000000' }, { type: 'value', assetId: 'flat', date: '2026-12-20', price: '1300000' }), 'flat', '2020-01-01');
    const h = history(p, new Map(), MARKET, TODAY);
    expect(h.assets.get('flat')!.map(x => [x.date, x.profit.toFixed(), x.gap])).toEqual([['2020-01-01', '0', false], ['2026-12-10', '200000', true], ['2026-12-20', '300000', true], ['2026-12-27', '300000', true]]);
    expect(h.all.at(-1)!.profit.toFixed()).toBe('300000');
  });
  test('an asset without a cost is named and left out, and pounds alone draw nothing', () => {
    const h = history(book({ type: 'open', assetId: 'shares', quantity: '1', price: '10' }, { type: 'deposit', assetId: 'bank', amount: '5' }), new Map(), MARKET, TODAY);
    expect(h.left.map(a => a.id)).toEqual(['shares']); expect(h.all).toEqual([]);
  });
  test('old history is weekly, the past year daily, and both ends are always there', () => {
    const d = daysOf('2020-01-01', TODAY); expect(d[0]).toBe('2020-01-01'); expect(d.at(-1)).toBe(TODAY); expect(d.length).toBeLessThan(700); expect(d).toEqual([...new Set(d)].sort()); expect(daysOf(TODAY, TODAY)).toEqual([TODAY]);
  });
});
describe('alerts', () => {
  const now = Date.parse('2026-12-27T12:00:00Z'), live = { ...MARKET, gold: { price: '6000', source: 'MetalCharts', observedAt: '2026-12-27T11:00:00Z' } }, keys = (p: Portfolio, m = live) => alertsOf(calculate(p, m), m, TODAY, [], now).map(a => a.key);
  test('point out old prices, valuations, missing costs and one heavy kind, and nothing else', () => {
    expect(keys(book({ type: 'open', assetId: 'gold', quantity: '10', price: '5250', cost: '45000' }, { type: 'deposit', assetId: 'bank', amount: '50000' }))).toEqual([]);
    expect(keys(book({ type: 'open', assetId: 'shares', date: '2026-11-01', quantity: '1', price: '10' }, { type: 'open', assetId: 'flat', date: '2026-01-01', quantity: '1', price: '1000000', cost: '1' }))).toEqual(['old-shares', 'cost-shares', 'value-flat', 'heavy-real_estate']);
    expect(HEAVY).toBe(60);
  });
  test('say when a market price someone relies on is late', () => {
    const late = { ...live, gold: { ...live.gold, observedAt: '2026-12-27T05:00:00Z' } }, p = book({ type: 'open', assetId: 'gold', quantity: '1', price: '5250', cost: '1' }, { type: 'deposit', assetId: 'bank', amount: '5250' });
    expect(keys(p, late)).toEqual(['market']); expect(keys(book({ type: 'deposit', assetId: 'bank', amount: '5' }, { type: 'open', assetId: 'home', quantity: '5', price: '1' }), late)).toEqual(['heavy-cash']);
    expect(isFresh({ source: 'ExchangeRate-API', observedAt: '2026-12-26T12:00:00Z' }, now)).toBe(true);
  });
});
describe('hourly currency rates', () => {
  const body = { base: 'USD', timestamp: 1798326009, rates: { EGP: 50, EUR: 0.8, GBP: 0.5, SAR: 3.75, AED: 3.6725, KWD: 0.25 } };
  test('are read, and kept only when the daily rates agree', () => {
    const { quotes } = readHourly(body), daily = quotes.map(q => ({ ...q, price: q.symbol === 'EUR' ? '40' : q.price }));
    expect(quotes.find(q => q.symbol === 'KWD')!.price).toBe('200.000000'); expect(agreeing(quotes, daily).map(q => q.symbol)).not.toContain('EUR'); expect(agreeing(quotes, daily)).toHaveLength(5); expect(agreeing(quotes, [])).toEqual([]);
    for (const bad of [{}, { ...body, base: 'EUR' }, { ...body, rates: { ...body.rates, KWD: 0 } }]) expect(() => readHourly(bad)).toThrow();
  });
});
