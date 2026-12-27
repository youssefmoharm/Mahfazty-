import { describe, expect, test } from 'vitest';
import { calculate, changeSince, D, snapshot, snapshotNear } from '@/lib/ledger';
import type { Snapshot } from '@/lib/types';
import { book, MARKET, tx, type Short } from './build';

const run = (...list: Short[]) => calculate(book(...list), MARKET);
const pos = (t: ReturnType<typeof run>, id: string) => t.ledger.positions.get(id)!;
const s = (x: { toString(): string } | null) => x === null ? null : x.toString();
const cash: Short = { type: 'deposit', assetId: 'bank', amount: '100000' };
const borrow: Short = { type: 'borrow', liabilityId: 'loan', amount: '20000' };

describe('cost and gains', () => {
  test('average cost includes buying fees, and a sale leaves it unchanged', () => {
    const r = run(cash,
      { type: 'buy', assetId: 'gold', quantity: '10', amount: '40000', fee: '100', accountId: 'bank' },
      { type: 'buy', assetId: 'gold', quantity: '10', amount: '45900', accountId: 'bank' },
      { type: 'sell', assetId: 'gold', quantity: '5', amount: '25000', fee: '50', accountId: 'bank' });
    const g = pos(r, 'gold');
    expect(s(g.cost!.div(g.quantity))).toBe('4300');
    expect(s(g.realised)).toBe(String(25000 - 50 - 21500));
    expect(s(pos(r, 'bank').quantity)).toBe(String(100000 - 40100 - 45900 + 24950));
  });
  test('selling everything leaves no stray cost, even when the average does not divide evenly', () => {
    const r = run({ type: 'buy', assetId: 'shares', quantity: '3', amount: '100' }, { type: 'sell', assetId: 'shares', quantity: '1', amount: '40' }, { type: 'sell', assetId: 'shares', quantity: '2', amount: '80' });
    expect([s(pos(r, 'shares').cost), s(pos(r, 'shares').realised)]).toEqual(['0', '20']);
  });
  test('an unknown cost stays unknown instead of becoming a gain', () => {
    const r = run({ type: 'open', assetId: 'gold', quantity: '10', price: '5250' }, { type: 'sell', assetId: 'gold', quantity: '4', amount: '21000' });
    expect(pos(r, 'gold').cost).toBeNull();
    expect(r.ledger.saleGains.size).toBe(0);
    expect(r.holdings.find(h => h.asset.id === 'gold')!.gain).toBeNull();
    expect(s(r.unrealised)).toBe('0');
  });
  test('small decimals add up exactly', () => {
    expect(s(run({ type: 'deposit', assetId: 'bank', amount: '0.1' }, { type: 'deposit', assetId: 'bank', amount: '0.2' }).netWorth)).toBe('0.3');
  });
});

describe('moving money', () => {
  test('a transfer changes neither net worth, money added nor gain, and carries its cost', () => {
    const before = run(cash), after = run(cash, { type: 'transfer', assetId: 'bank', toAssetId: 'home', amount: '30000' });
    expect([s(after.netWorth), s(after.ledger.contributed)]).toEqual([s(before.netWorth), s(before.ledger.contributed)]);
    const fx = run({ type: 'buy', assetId: 'usd', quantity: '100', amount: '4800' }, { type: 'transfer', assetId: 'usd', toAssetId: 'usd2', amount: '40', currency: 'USD', rate: '50' });
    expect([s(pos(fx, 'usd').cost), s(pos(fx, 'usd2').cost), s(pos(fx, 'usd').realised)]).toEqual(['2880', '1920', '0']);
  });
  test('dividends and interest are income, not added money', () => {
    const r = run(cash, { type: 'dividend', assetId: 'gold', amount: '500', accountId: 'bank' });
    expect([s(r.ledger.contributed), s(r.income), s(r.netWorth)]).toEqual(['100000', '500', '100500']);
  });
  test('interest in dollars is paid into the dollar account at the rate of the day', () => {
    const r = run({ type: 'deposit', assetId: 'usd', amount: '100', currency: 'USD', rate: '48' }, { type: 'interest', assetId: 'usd', amount: '10', currency: 'USD', rate: '50', accountId: 'usd' });
    expect([s(pos(r, 'usd').quantity), s(pos(r, 'usd').cost), s(r.income), s(r.netWorth)]).toEqual(['110', '5300', '500', '5500']);
  });
  test('foreign amounts convert at the recorded rate, and the value uses the current one', () => {
    const r = run({ type: 'deposit', assetId: 'usd', amount: '100', currency: 'USD', rate: '48' });
    expect([s(pos(r, 'usd').cost), s(r.ledger.contributed), s(r.netWorth), s(r.unrealised)]).toEqual(['4800', '4800', '5000', '200']);
  });
  test('spending dollars that rose in value records the currency gain', () => {
    const r = run({ type: 'deposit', assetId: 'usd', amount: '100', currency: 'USD', rate: '40' }, { type: 'buy', assetId: 'shares', quantity: '1', amount: '50', currency: 'USD', rate: '50', accountId: 'usd' });
    expect([s(pos(r, 'usd').realised), s(pos(r, 'usd').cost), s(pos(r, 'shares').cost)]).toEqual(['500', '2000', '2500']);
  });
});

describe('liabilities', () => {
  test('net worth is assets less liabilities, and the two stay separate', () => {
    const r = run(cash, { type: 'borrow', liabilityId: 'loan', amount: '30000' });
    expect([s(r.totalAssets), s(r.totalLiabilities), s(r.netWorth)]).toEqual(['100000', '30000', '70000']);
  });
  test('borrowing into an account does not raise net worth', () => {
    expect(s(run(cash, { ...borrow, accountId: 'bank' }).netWorth)).toBe('100000');
  });
  test('repaying from an account lowers cash and debt together; interest is a real cost', () => {
    const r = run(cash, borrow, { type: 'repay', liabilityId: 'loan', amount: '5000', fee: '300', accountId: 'bank' });
    expect(s(r.netWorth)).toBe(String(100000 - 20000 - 300));
    expect(s(r.ledger.debts.get('loan')!.balance)).toBe('15000');
  });
  test('a dollar debt is valued at the current rate', () => {
    expect(s(run(cash, { type: 'borrow', liabilityId: 'usdloan', amount: '100', currency: 'USD', rate: '48' }).totalLiabilities)).toBe('5000');
  });
});

describe('prices', () => {
  test('gold is weight × purity × the price of pure gold', () => {
    expect(s(run({ type: 'open', assetId: 'gold', quantity: '10', price: '5000' }).totalAssets)).toBe('52500');
  });
  test('an older valuation never replaces a newer price', () => {
    const r = run({ type: 'open', assetId: 'shares', quantity: '1', price: '10' }, { type: 'value', assetId: 'shares', price: '5200', date: '2026-12-10' }, { type: 'value', assetId: 'shares', price: '100', date: '2026-12-05' });
    expect(s(r.totalAssets)).toBe('5200');
  });
  test('a missing price is named and left out, never counted as zero in silence', () => {
    const r = calculate(book(cash, { type: 'open', assetId: 'gold', quantity: '10', price: '5000' }), {});
    expect(s(r.totalAssets)).toBe('100000');
    expect(r.missing).toEqual([{ id: 'gold', name: 'gold', kind: 'asset' }]);
  });
  test('part ownership counts only that share of the value', () => {
    expect(s(run({ type: 'open', assetId: 'flat', quantity: '0.5', price: '3000000' }).totalAssets)).toBe('1500000');
  });
});

describe('history', () => {
  test.each<[string, Short[]]>([
    ['selling more than is held', [{ type: 'buy', assetId: 'gold', quantity: '1', amount: '5000' }, { type: 'sell', assetId: 'gold', quantity: '2', amount: '10000' }]],
    ['spending more than an account holds', [{ type: 'buy', assetId: 'gold', quantity: '1', amount: '5000', accountId: 'bank' }]],
    ['repaying more than is owed', [{ type: 'borrow', liabilityId: 'loan', amount: '100' }, { type: 'repay', liabilityId: 'loan', amount: '101' }]],
    ['selling before buying', [{ type: 'buy', assetId: 'gold', quantity: '1', amount: '5000' }, { type: 'sell', assetId: 'gold', quantity: '1', amount: '1', date: '2026-11-01' }]],
  ])('%s is reported', (_, list) => expect(run(...list).ledger.problems.length).toBeGreaterThan(0));
  test('deleted entries stay in the history but not in the totals', () => {
    expect(s(run(cash, { ...cash, deletedAt: '2026-12-02' }).netWorth)).toBe('100000');
  });
  test('a period splits into money added and everything else', () => {
    const p = book({ ...cash, date: '2026-11-01' }, { type: 'buy', assetId: 'gold', quantity: '10', amount: '50000', accountId: 'bank', date: '2026-11-02' });
    const was = snapshot(p, { ...MARKET, gold: { ...MARKET.gold!, price: '5714.285714' } }, '2026-11-30');
    p.transactions.push(tx({ type: 'deposit', assetId: 'bank', amount: '7000', date: '2026-12-05' }));
    const c = changeSince(was, calculate(p, MARKET));
    expect([s(c.total), s(c.added), s(c.rest)]).toEqual(['9500', '7000', '2500']);
  });
  test('a transaction entered late counts as money added, not as a gain', () => {
    const p = book({ ...cash, date: '2026-11-01' }), was = snapshot(p, MARKET, '2026-11-30');
    p.transactions.push(tx({ type: 'deposit', assetId: 'bank', amount: '900', date: '2026-10-01' }));
    const c = changeSince(was, calculate(p, MARKET));
    expect([s(c.added), s(c.rest)]).toEqual(['900', '0']);
  });
  test('a missing day is not filled from a distant one', () => {
    const snap = (date: string) => ({ date }) as Snapshot, all = [snap('2026-10-01'), snap('2026-11-25')];
    expect(snapshotNear(all, '2026-11-27', 3)?.date).toBe('2026-11-25');
    expect(snapshotNear(all, '2026-11-20', 3)).toBeNull();
  });
});

test('for any history with known costs, net worth equals money added plus every kind of gain', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, amt = (max: number) => (rnd() * max + 1).toFixed(2);
  for (let round = 0; round < 60; round++) {
    const list: Short[] = [{ type: 'deposit', assetId: 'bank', amount: '1000000' }, { type: 'deposit', assetId: 'usd', amount: '20000', currency: 'USD', rate: '47.35' }, { ...borrow, amount: '90000' }, { type: 'buy', assetId: 'gold', quantity: '100', amount: amt(500000) }];
    let interest = new D(0);
    for (let i = 0; i < 25; i++) {
      const usd = rnd() < 0.4, side = usd ? { accountId: 'usd', currency: 'USD' as const, rate: (45 + rnd() * 9).toFixed(4) } : { accountId: rnd() < 0.7 ? 'bank' : null };
      const max = usd ? 300 : 15000, k = Math.floor(rnd() * 7);
      if (k === 0) list.push({ type: 'buy', assetId: 'gold', quantity: amt(3), amount: amt(max), fee: amt(20), ...side });
      if (k === 1) list.push({ type: 'sell', assetId: 'gold', quantity: amt(2), amount: amt(max), fee: '0.50', ...side });
      if (k === 2) list.push({ type: 'transfer', assetId: 'bank', toAssetId: 'home', amount: amt(500) });
      if (k === 3) list.push({ type: 'dividend', assetId: 'gold', amount: amt(max), ...side, accountId: side.accountId ?? 'bank' });
      if (k === 4) list.push({ type: 'withdraw', assetId: 'usd', amount: amt(100), currency: 'USD', rate: '49.11' });
      if (k === 5) { const fee = amt(50); interest = interest.plus(fee); list.push({ type: 'repay', liabilityId: 'loan', amount: amt(900), fee, accountId: 'bank' }); }
      if (k === 6) list.push({ type: 'fee', assetId: 'gold', amount: amt(80), accountId: 'bank' });
    }
    const r = run(...list), fees = [...r.ledger.positions.values()].reduce((t, p) => t.plus(p.fees), new D(0));
    expect(r.ledger.problems).toEqual([]);
    expect(r.netWorth.toFixed(2)).toBe(r.ledger.contributed.plus(r.realised).plus(r.unrealised).plus(r.income).minus(fees).minus(interest).toFixed(2));
  }
});
