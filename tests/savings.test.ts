import { describe, expect, test } from 'vitest';
import { D, calculate } from '@/lib/ledger';
import { addMonths, certificateState, circleState, openCircle, payCircle, payDay, payouts, planAlerts, receiveCircle, type Certificate, type Circle } from '@/lib/savings';
import type { Asset, Portfolio, Tx } from '@/lib/types';
import { MARKET, book, type Short } from './build';

const TODAY = '2026-12-27';
const saved = (id: string, form: string, currency: Asset['currency'] = 'EGP'): Asset => ({ id, category: 'savings', name: id, unit: 'money', currency, fineness: null, form, kind: null, location: null, acquiredOn: null, priceMode: 'manual' });
const withPlans = (...list: Short[]): Portfolio => { const p = book(...list); return { ...p, assets: [...p.assets, saved('cert', 'certificate'), saved('usdcert', 'certificate', 'USD'), saved('ring', 'circle')], liabilities: [...p.liabilities, { id: 'ringdebt', name: 'ring', currency: 'EGP' }] }; };
const cert = (x: Partial<Certificate> = {}): Certificate => ({ assetId: 'cert', rates: ['24'], pays: 'month', startsOn: '2026-01-31', endsOn: '2027-01-31', ...x });
const ring = (x: Partial<Circle> = {}): Circle => ({ assetId: 'ring', liabilityId: 'ringdebt', installment: '1000', every: 'month', members: 10, turn: 4, startsOn: '2026-10-01', paidBefore: 0, receivedBefore: false, ...x });

describe('certificates', () => {
  test('months end where the calendar says', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28'); expect(addMonths('2027-11-30', 3)).toBe('2028-02-29'); expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
  });
  test('pay what the rate says, month by month, by year, or once at the end', () => {
    const monthly = payouts(cert(), new D(100000)); expect(monthly).toHaveLength(12); expect(monthly[0]!.amount.toFixed()).toBe('2000'); expect(monthly.at(-1)!.date).toBe('2027-01-31');
    expect(payouts(cert({ pays: 'quarter' }), new D(100000)).map(d => d.amount.toFixed())).toEqual(['6000', '6000', '6000', '6000']);
    const steps = cert({ rates: ['27', '22', '17'], pays: 'year', startsOn: '2026-01-01', endsOn: '2029-01-01' }); expect(payouts(steps, new D(1000)).map(d => d.amount.toFixed())).toEqual(['270', '220', '170']);
    expect(payouts({ ...steps, pays: 'end' }, new D(1000))).toEqual([{ date: '2029-01-01', amount: new D(660) }]);
  });
  test('count at face value, and interest only once it is recorded', () => {
    const p = withPlans({ type: 'open', assetId: 'cert', quantity: '100000', price: '1', cost: '100000', createdAt: '2026-10-15T00:00:00Z' }, { type: 'interest', assetId: 'cert', accountId: 'bank', amount: '2000', date: '2026-11-30' }), t = calculate(p, MARKET);
    expect(t.netWorth.toFixed()).toBe('102000'); expect(t.unrealised.toFixed()).toBe('0'); expect(t.income.toFixed()).toBe('2000');
    const s = certificateState(cert(), p, TODAY);
    // Only payments since it was added are asked about, and the November one is recorded.
    expect(s.waiting.map(d => d.date)).toEqual(['2026-10-31']); expect(s.next!.date).toBe('2026-12-31');
  });
  test('in dollars follow the rate; without one they are left out and named', () => {
    const p = withPlans({ type: 'open', assetId: 'usdcert', quantity: '1000', price: '1', currency: 'USD', rate: '48', cost: '48000' });
    expect(calculate(p, MARKET).unrealised.toFixed()).toBe('2000'); expect(calculate(p, {}).missing.map(m => m.id)).toEqual(['usdcert']);
  });
  test('ask to be cashed in once they mature, then stop', () => {
    const c = cert({ endsOn: '2026-12-20', startsOn: '2025-12-20' }), open: Short = { type: 'open', assetId: 'cert', quantity: '5000', price: '1', cost: '5000', createdAt: '2026-12-21T00:00:00Z' }, plans = { certificates: [c], circles: [] };
    expect(planAlerts(plans, withPlans(open), TODAY).map(a => a.key)).toEqual(['ended-cert']);
    const done = withPlans(open, { type: 'sell', assetId: 'cert', quantity: '5000', amount: '5000', accountId: 'bank' }); expect(planAlerts(plans, done, TODAY)).toEqual([]); expect(calculate(done, MARKET).netWorth.toFixed()).toBe('5000');
  });
});

describe('savings circles', () => {
  const add = (p: Portfolio, ...list: Tx[]): Portfolio => ({ ...p, transactions: [...p.transactions, ...list] });
  test('never change net worth: before the turn the circle owes the person, after it the person owes the circle', () => {
    const c = ring(); let p = withPlans({ type: 'deposit', assetId: 'bank', amount: '50000', date: '2026-09-01' });
    const worth = () => { const t = calculate(p, MARKET); expect(t.ledger.problems).toEqual([]); return { net: t.netWorth.toFixed(), assets: t.totalAssets.toFixed(), debts: t.totalLiabilities.toFixed(), added: t.ledger.contributed.toFixed(), gain: t.unrealised.plus(t.realised).toFixed() }; };
    for (let i = 1; i <= 3; i++) p = add(p, payCircle(c, p, `p${i}`, payDay(c, i), 'bank'));
    expect(worth()).toEqual({ net: '50000', assets: '50000', debts: '0', added: '50000', gain: '0' }); expect(circleState(c, p, TODAY)).toMatchObject({ paid: 3, received: false, late: 0, next: '2027-01-01' });
    p = add(p, ...receiveCircle(c, p, ['r1', 'r2'], '2027-01-01', 'bank'));
    expect(worth()).toEqual({ net: '50000', assets: '57000', debts: '7000', added: '50000', gain: '0' }); expect(circleState(c, p, '2027-01-01').balance.toFixed()).toBe('-7000');
    for (let i = 4; i <= 10; i++) p = add(p, payCircle(c, p, `p${i}`, payDay(c, i), 'bank'));
    expect(worth()).toEqual({ net: '50000', assets: '50000', debts: '0', added: '50000', gain: '0' }); expect(circleState(c, p, '2027-08-01')).toMatchObject({ paid: 10, done: true, next: null });
  });
  test('the last turn leaves nothing owed, and the first leaves everything', () => {
    let p = withPlans(); const last = ring({ turn: 10 }); for (let i = 1; i <= 10; i++) p = add(p, payCircle(last, p, `x${i}`, payDay(last, i), null));
    const r = receiveCircle(last, p, ['a', 'b'], '2027-07-01', 'bank'); expect(r.map(x => [x.type, x.amount])).toEqual([['sell', '10000']]);
    expect(receiveCircle(ring({ turn: 1 }), withPlans(), ['a', 'b'], TODAY, 'bank').map(x => [x.type, x.amount])).toEqual([['borrow', '10000']]);
  });
  test('one already running starts from where it stands', () => {
    const before = ring({ paidBefore: 2 }), after = ring({ paidBefore: 6, receivedBefore: true });
    const a = add(withPlans(), openCircle(before, 'o', TODAY, 1)!), b = add(withPlans(), openCircle(after, 'o', TODAY, 1)!);
    expect(calculate(a, MARKET).netWorth.toFixed()).toBe('2000'); expect(calculate(b, MARKET).netWorth.toFixed()).toBe('-4000');
    expect(circleState(before, a, TODAY)).toMatchObject({ paid: 2, late: 1 }); expect(circleState(after, b, TODAY)).toMatchObject({ paid: 6, received: true });
    expect(planAlerts({ certificates: [], circles: [before] }, a, TODAY).map(x => x.key)).toEqual(['late-ring']);
    expect(payCircle(after, b, 'z', TODAY, 'bank').type).toBe('repay'); expect(openCircle(ring({ paidBefore: 10, receivedBefore: true }), 'o', TODAY, 1)).toBeNull();
  });
  test('weekly and twice-monthly days', () => {
    expect([1, 2, 3, 4].map(n => payDay({ startsOn: '2026-10-01', every: 'half' }, n))).toEqual(['2026-10-01', '2026-10-16', '2026-11-01', '2026-11-16']); expect(payDay({ startsOn: '2026-10-01', every: 'week' }, 3)).toBe('2026-10-15');
  });
  test('a deleted payment is asked for again', () => {
    const c = ring({ startsOn: '2026-12-01' }), p = withPlans(), x = payCircle(c, p, 'p1', '2026-12-01', null);
    expect(circleState(c, add(p, x), TODAY).late).toBe(0); expect(circleState(c, add(p, { ...x, deletedAt: 'now' }), TODAY).late).toBe(1);
  });
});
