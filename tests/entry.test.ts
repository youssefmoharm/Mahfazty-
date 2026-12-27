import { describe, expect, test } from 'vitest';
import { prepareAsset, prepareTx, valuesOf } from '@/lib/entry';
import { readNumber } from '@/lib/format';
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
    const old = start.transactions[1]!, p = prepareTx(valuesOf(old, start), ids, c, old);
    expect(p.errors).toEqual({}); expect(p.tx).toMatchObject({ quantity: '10', price: '5250', date: old.date });
  });
});
test('a new asset starts at the market price, and needs a price where there is none', () => {
  expect(prepareAsset({ category: 'gold', fineness: '875', form: 'bars', quantity: '4', currency: 'EGP' }, ids, c).tx!.price).toBe('5250');
  expect(prepareAsset({ category: 'stocks', name: 'A share', quantity: '4', currency: 'EGP' }, ids, c).errors.price).toBeTruthy();
});
