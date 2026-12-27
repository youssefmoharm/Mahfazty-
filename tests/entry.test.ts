import { describe, expect, test } from 'vitest';
import { prepareAsset, prepareTx, valuesOf } from '@/lib/entry';
import { readNumber } from '@/lib/format';
import { gramThen, purchase } from '@/lib/ledger';
import { MARKET, book } from './build';

const ids = { asset: 'new', tx: 'x', liability: 'debt' }, start = book({ type: 'open', assetId: 'bank', quantity: '1000', price: '1' }, { type: 'open', assetId: 'gold', quantity: '10', price: '5250' });
const c = { portfolio: start, market: MARKET, today: '2026-12-27', lang: 'en' as const }, tx = (v: Record<string, string>) => prepareTx({ date: '2026-12-20', currency: 'EGP', ...v }, ids, c);

test('numbers can be typed in Arabic or Latin digits', () => {
  expect([readNumber('١٠٠٬٠٠٠'), readNumber('1,250.5'), readNumber('٣٫٥')]).toEqual(['100000', '1250.5', '3.5']);
  expect(readNumber('')).toBeNull();
  for (const bad of ['abc', '-5', '1e9', '1.2.3']) expect(readNumber(bad), bad).toBeUndefined();
});
describe('a new transaction', () => {
  test('is previewed with the net worth it leads to', () => {
    const p = tx({ type: 'sell', assetId: 'gold', quantity: '2', amount: '11000', accountId: 'bank' });
    expect(p.errors).toEqual({}); expect(p.after!.netWorth.toFixed()).toBe('54000');
  });
  test('is refused when it is empty, in the future, or more than there is', () => {
    expect(Object.keys(tx({ type: 'buy', assetId: 'gold' }).errors)).toEqual(expect.arrayContaining(['quantity', 'amount']));
    expect(tx({ type: 'deposit', assetId: 'bank', amount: '5', date: '2026-12-28' }).errors.date).toBeTruthy();
    expect(tx({ type: 'withdraw', assetId: 'bank', amount: '1000.01' }).errors.amount).toBeTruthy();
    expect(tx({ type: 'sell', assetId: 'gold', quantity: '11', amount: '1' }).errors.quantity).toBeTruthy();
  });
  test('cannot start from an asset the person does not have', () => { expect(tx({ type: 'deposit', assetId: 'someone-elses', amount: '5' }).errors.assetId).toBeTruthy(); });
  test('cannot move money between accounts in different currencies', () => { expect(tx({ type: 'transfer', assetId: 'bank', toAssetId: 'usd', amount: '5' }).errors.toAssetId).toBeTruthy(); });
  test('is flagged when an identical one exists that day', () => {
    const p = prepareTx({ type: 'deposit', assetId: 'bank', amount: '5', date: '2026-12-01', currency: 'EGP' }, ids, { ...c, portfolio: book(...start.transactions, { type: 'deposit', assetId: 'bank', amount: '5' }) });
    expect(p.twin).toBe(true);
  });
  test('opens for editing with the same answers, and saves back unchanged', () => {
    const old = start.transactions[1]!, p = prepareTx({ ...valuesOf(old, start), cost: '50000', acquiredOn: '2026-11-11' }, ids, c, old);
    expect(p.errors).toEqual({}); expect(p.tx).toMatchObject({ quantity: '10', price: '5250', date: old.date });
  });
});
test('a new asset starts at the market price, and needs a price where there is none', () => {
  expect(prepareAsset({ category: 'gold', fineness: '875', form: 'bars', quantity: '4', currency: 'EGP', cost: '20000', acquiredOn: '2026-11-11' }, ids, c).tx!.price).toBe('5250');
  expect(prepareAsset({ category: 'stocks', name: 'A share', quantity: '4', currency: 'EGP' }, ids, c).errors.price).toBeTruthy();
});

describe('what an asset cost', () => {
  // The real prices of 11 November 2026: pure gold at 6,960.62 pounds a gram.
  const day = { date: '2026-11-11', source: 'currency-api', prices: { gold: '6960.622000', USD: '53.321672' } };
  const coin = (v: Record<string, string>, x = {}) => prepareAsset({ category: 'gold', fineness: '750', form: 'coins', quantity: '2', cost: '11800', acquiredOn: '2026-11-11', gift: 'no', ...v }, ids, { ...c, day, ...x });
  const split = (v: Record<string, string>) => { const { tx: x } = coin(v), p = purchase(x!)!; return [p.metal?.toFixed(), p.making?.toFixed(), p.worked, p.short]; };

  test('is needed for everything except pounds', () => {
    for (const k of ['gold', 'silver', 'stocks', 'funds', 'real_estate', 'other']) expect(prepareAsset({ category: k, fineness: k === 'gold' ? '875' : '999', quantity: '1', price: '5', name: 'x', currency: 'EGP' }, ids, c).errors.cost, k).toBeTruthy();
    expect(prepareAsset({ category: 'cash', currency: 'USD', quantity: '1' }, ids, c).errors.cost).toBeTruthy();
    expect(prepareAsset({ category: 'cash', currency: 'EGP', quantity: '1' }, ids, c).errors).toEqual({});
    expect(coin({ acquiredOn: '' }).errors.acquiredOn).toBeTruthy();
    const old = start.transactions[1]!; expect(prepareTx(valuesOf(old, start), ids, c, old).errors.cost).toBeTruthy();
  });
  test('splits into the gold of that day and the making charge', () => {
    expect(coin({}).tx).toMatchObject({ cost: '11800', dayPrice: '5220.47', daySource: 'currency-api', making: null });
    expect(split({})).toEqual(['10440.94', '1359.06', true, false]);
  });
  test('never shows a making charge below zero', () => {
    expect(split({ fineness: '875' })).toEqual(['12181.08', undefined, false, true]);
    expect(split({ fineness: '1000' })).toEqual(['13921.24', undefined, false, true]);
  });
  test('follows what the person enters over what was looked up', () => {
    expect(split({ making: '٥٠٠' })).toEqual(['11300', '500', false, false]);
    expect(gramThen(coin({ making: '500' }).tx!)).toMatchObject({ looked: false }); expect(gramThen(coin({ making: '500' }).tx!)!.price.toFixed()).toBe('5650');
    expect(split({ making: '0' })).toEqual(['11800', '0', false, false]);
    expect(split({ dayPrice: '5500' })).toEqual(['11000', '800', true, false]); expect(coin({ dayPrice: '5500' }).tx!.daySource).toBeNull();
    expect(coin({ making: '11800' }).errors.making).toBeTruthy();
  });
  test('is saved without a split when that day has no price, and another day’s is never used', () => {
    for (const x of [{ day: null }, { day: { ...day, date: '2026-11-10' } }]) { const p = coin({}, x); expect(p.errors).toEqual({}); expect(p.tx).toMatchObject({ dayPrice: null, daySource: null }); expect(purchase(p.tx!)!.making).toBeNull(); }
  });
  test('of a gift is what it was worth that day', () => {
    const p = coin({ gift: 'yes', cost: '', making: '900' }); expect(p.errors).toEqual({}); expect(p.tx).toMatchObject({ gift: true, cost: '10440.94', making: null });
    expect(coin({ gift: 'yes', cost: '' }, { day: null }).errors.cost).toBeTruthy();
  });
  test('survives an edit even when the day can no longer be looked up', () => {
    const made = coin({}), next = made.next!, x = made.tx!, again = prepareTx({ ...valuesOf(x, next), memo: 'receipt' }, ids, { ...c, portfolio: next }, x);
    expect(again.errors).toEqual({}); expect(again.tx).toMatchObject({ dayPrice: '5220.47', daySource: 'currency-api' }); expect(again.asset!.acquiredOn).toBe('2026-11-11');
    const moved = prepareTx({ ...valuesOf(x, next), acquiredOn: '2026-11-12' }, ids, { ...c, portfolio: next }, x); expect(moved.tx!.dayPrice).toBeNull(); expect(moved.next!.assets.at(-1)!.acquiredOn).toBe('2026-11-12');
  });
});
