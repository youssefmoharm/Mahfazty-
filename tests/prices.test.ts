import { describe, expect, test } from 'vitest';
import { D } from '@/lib/ledger';
import { readDay } from '@/server/day-prices';
import { readMetal, readRates } from '@/server/prices';

const rates = { result: 'success', time_last_update_unix: 1798329600, rates: { USD: 1, EGP: 50, EUR: 0.8, GBP: 0.5, SAR: 3.75, AED: 3.6725, KWD: 0.25 } };
describe('currency rates', () => {
  test('become pounds per unit of each currency', () => {
    const { quotes, at } = readRates(rates), of = (s: string) => quotes.find(q => q.symbol === s)?.price;
    expect([of('USD'), of('EUR'), of('GBP'), of('KWD')]).toEqual(['50.000000', '62.500000', '100.000000', '200.000000']);
    expect(quotes.some(q => (q.symbol as string) === 'EGP')).toBe(false);
    expect(at.toISOString()).toBe('2026-12-27T00:00:00.000Z');
  });
  test('are refused when the answer is an error, incomplete or nonsense', () => {
    for (const bad of [{}, { ...rates, result: 'error' }, { ...rates, rates: { ...rates.rates, EGP: 0 } }, { ...rates, rates: { ...rates.rates, EUR: 'x' } }, { ...rates, time_last_update_unix: 9e9 }]) expect(() => readRates(bad)).toThrow();
  });
});
describe('metal prices', () => {
  const gold = { price: 3110.34768, currency: 'USD', unit: 'toz', timestamp: '2026-12-26T12:00:00Z' };
  test('turn dollars per troy ounce into pounds per gram', () => { expect(readMetal('gold', gold, new D(50)).price).toBe('5000.000000'); });
  test('are refused in another currency or unit, or without a time or a price', () => {
    for (const bad of [{ ...gold, currency: 'EUR' }, { ...gold, unit: 'gram' }, { ...gold, timestamp: undefined }, { ...gold, price: null }]) expect(() => readMetal('gold', bad, new D(50))).toThrow();
  });
});
describe('prices of a past day', () => {
  const body = { date: '2026-11-11', xau: { egp: 216499.53920338, usd: 4060.25417191, xag: 76.79765317, eur: 3500, gbp: 3000, sar: 15225, aed: 14911, kwd: 1240 } };
  test('are read as pounds per pure gram and per unit', () => { const p = readDay(body, '2026-11-11'); expect([p.gold, p.USD, Number(p.silver).toFixed(2)]).toEqual(['6960.621817', '53.321672', '90.64']); });
  test('are refused for another day or with a price missing', () => {
    expect(() => readDay(body, '2026-11-12')).toThrow(); expect(() => readDay({ ...body, xau: { ...body.xau, egp: 0 } }, '2026-11-11')).toThrow(); expect(() => readDay({}, '2026-11-11')).toThrow();
  });
});
