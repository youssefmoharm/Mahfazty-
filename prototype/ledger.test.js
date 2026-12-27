// Run with: node --test
const test = require('node:test'), assert = require('node:assert/strict');
const { calculate, snapshot, explain } = require('./ledger.js'), { sampleData, sampleSnapshots, TODAY, MARKET } = require('./sample.js');

const base = () => ({
  assets: [
    { id: 'gold', c: 'gold', u: 'g', price: 5000, pd: '2026-01-01' },
    { id: 'bank', c: 'cash', ccy: 'EGP', u: 'EGP' }, { id: 'home', c: 'cash', ccy: 'EGP', u: 'EGP' },
    { id: 'usd', c: 'cash', ccy: 'USD', u: 'USD', price: 50, pd: '2026-01-01' }, { id: 'usd2', c: 'cash', ccy: 'USD', u: 'USD', price: 50, pd: '2026-01-01' },
  ],
  debts: [{ id: 'loan' }], tx: [],
});
const run = (...tx) => { const d = base(); d.tx = tx.map((x, i) => ({ id: String(i), no: i, d: '2026-12-01', ...x })); return calculate(d); };
const cash = { type: 'deposit', a: 'bank', amt: 100000 };

test('sample data adds up to the figures on the overview', () => {
  const r = calculate(sampleData());
  assert.deepEqual([r.totalAssets, r.totalDebts, r.netWorth, r.added['2026-12'], r.problems.length], [5100000, 750000, 4350000, 60000, 0]);
});
test('average cost includes buying fees and a sale leaves it unchanged', () => {
  const r = run(cash, { type: 'buy', a: 'gold', qty: 10, amt: 40000, fee: 100, acct: 'bank' }, { type: 'buy', a: 'gold', qty: 10, amt: 45900, acct: 'bank' }, { type: 'sell', a: 'gold', qty: 5, amt: 25000, fee: 50, acct: 'bank' });
  assert.equal(r.pos.gold.cost / r.pos.gold.q, 4300);
  assert.equal(r.saleGain[3], 25000 - 50 - 21500);
  assert.equal(r.pos.bank.q, 100000 - 40100 - 45900 + 24950);
});
test('a transfer changes neither net worth, money added nor gain', () => {
  const before = run(cash), after = run(cash, { type: 'transfer', a: 'bank', to: 'home', amt: 30000 });
  assert.equal(after.netWorth, before.netWorth); assert.deepEqual(after.added, before.added);
  const fx = run({ type: 'buy', a: 'usd', qty: 100, amt: 4800 }, { type: 'transfer', a: 'usd', to: 'usd2', amt: 40 });
  assert.deepEqual([fx.pos.usd.cost, fx.pos.usd2.cost, fx.pos.usd.realised], [2880, 1920, 0]);
});
test('repaying from an account lowers cash and debt together; interest is a real cost', () => {
  const start = [cash, { type: 'borrow', debt: 'loan', amt: 20000 }];
  const r = run(...start, { type: 'repay', debt: 'loan', amt: 5000, fee: 300, acct: 'bank' });
  assert.equal(r.netWorth, run(...start).netWorth - 300); assert.equal(r.debt.loan.bal, 15000);
});
test('borrowing into an account does not raise net worth', () => assert.equal(run(cash, { type: 'borrow', debt: 'loan', amt: 20000, acct: 'bank' }).netWorth, 100000));
test('dividends and interest are income, not added money', () => {
  const r = run(cash, { type: 'dividend', a: 'gold', amt: 500, acct: 'bank' });
  assert.equal(r.added['2026-12'], 100000); assert.equal(r.pos.gold.income, 500); assert.equal(r.netWorth, 100500);
});
test('unknown cost stays unknown instead of becoming a gain', () => {
  const r = run({ type: 'open', a: 'gold', qty: 10, price: 5000 }, { type: 'sell', a: 'gold', qty: 4, amt: 20000 });
  assert.equal(r.pos.gold.cost, null); assert.deepEqual(r.saleGain, {});
});
test('an older valuation never replaces a newer price', () => {
  const r = run({ type: 'open', a: 'gold', qty: 1 }, { type: 'value', a: 'gold', price: 5200, d: '2026-12-10' }, { type: 'value', a: 'gold', price: 100, d: '2026-12-05' });
  assert.equal(r.pos.gold.price, 5200);
});
test('foreign amounts convert at the recorded rate', () => {
  const r = run({ type: 'deposit', a: 'usd', amt: 100, ccy: 'USD', rate: 48 });
  assert.deepEqual([r.pos.usd.cost, r.added['2026-12'], r.netWorth], [4800, 4800, 5000]);
});
test('selling, spending or repaying more than there is gets reported', () => {
  assert.equal(run({ type: 'buy', a: 'gold', qty: 1, amt: 5000 }, { type: 'sell', a: 'gold', qty: 2, amt: 10000 }).problems.length, 1);
  assert.equal(run({ type: 'buy', a: 'gold', qty: 1, amt: 5000, acct: 'bank' }).problems.length, 1);
  assert.equal(run({ type: 'borrow', debt: 'loan', amt: 100 }, { type: 'repay', debt: 'loan', amt: 101 }).problems.length, 1);
});
test('deleted entries stay in the history but not in the totals', () => assert.equal(run(cash, { ...cash, del: '2026-12-02' }).netWorth, 100000));
test('every period of the sample adds up, and category gains explain all of the market change', () => {
  const data = sampleData(), r = calculate(data), now = snapshot(data, TODAY);
  assert.equal(now.netWorth, r.netWorth);
  for (const s of sampleSnapshots(snapshot).filter(Boolean)) {
    const added = Object.entries(r.added).filter(([m]) => m > s.date.slice(0, 7)).reduce((t, [, v]) => t + v, 0), e = explain(s, now, added);
    assert.equal(s.netWorth + e.added + e.market, now.netWorth); assert.ok(Math.abs(e.rest) <= 5, `${s.date} ${e.rest}`);
  }
});
test('money moved between categories is not a gain for either one', () => {
  const d = base(); d.tx = [{ id: 'a', no: 1, d: '2026-11-01', ...cash }];
  const from = snapshot(d, '2026-11-30');
  d.tx.push({ id: 'b', no: 2, d: '2026-12-01', type: 'buy', a: 'gold', qty: 10, amt: 50000, acct: 'bank' });
  const e = explain(from, snapshot(d, '2026-12-31'), 0);
  assert.deepEqual(e.cats.map(c => c.gain), [0, 0]); assert.equal(e.market, 0);
});
test('sample market prices match the prices used to value sample assets', () => {
  const price = id => MARKET.find(m => m.id === id).price, asset = id => sampleData().assets.find(a => a.id === id).price;
  assert.deepEqual([price('gold21'), price('silver999'), price('usd')], [asset('gold-bars'), asset('silver-bars'), asset('dollars')]);
});
