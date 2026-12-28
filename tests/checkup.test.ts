import { describe, expect, test } from 'vitest';
import { compare } from '@/lib/big-purchase';
import { BLANK, fund, mixAlert, mixLines, mixNow, readMix, score } from '@/lib/checkup';
import { formatter } from '@/lib/format';
import { D, calculate } from '@/lib/ledger';
import { MARKET, book } from './build';

const f = formatter({ lang: 'en', base: 'EGP', rate: '1', hide: false }), of = (...x: Parameters<typeof book>) => calculate(book(...x), MARKET), n = (x: string | number) => new D(x);
// 60,000 in the bank, and 8 grams of 21K at 5,250: 42,000.
const usual = of({ type: 'deposit', assetId: 'bank', amount: '60000' }, { type: 'open', assetId: 'gold', quantity: '8', price: '5250', cost: '40000' });

describe('emergency fund', () => {
  test('counts the months cash covers, and what is still to add', () => {
    const e = fund({ ...BLANK, monthly: '15000' }, usual)!;
    expect([e.months.toNumber(), e.target.toNumber(), e.left.toNumber()]).toEqual([4, 90000, 30000]);
  });
  test('says nothing before the person says what a month costs', () => { expect(fund(BLANK, usual)).toBeNull(); expect(score(BLANK, usual, f)).toBeNull(); });
  test('never asks for less than nothing', () => expect(fund({ ...BLANK, monthly: '5000' }, usual)!.left.toNumber()).toBe(0));
});

describe('score', () => {
  test('adds up from its three parts', () => {
    // 4 of 6 months is 27 of 40. No debts is 30 of 30. The largest kind is 58.8%: (90 − 58.8) / 50 of 30 is 19.
    const s = score({ ...BLANK, monthly: '15000' }, usual, f)!;
    expect(s.parts.map(p => p.points)).toEqual([27, 30, 19]); expect(s.points).toBe(76); expect(s.step.part).toBe('savings'); expect(s.step.text[1]).toContain('30,000');
  });
  test('debts above six tenths of the assets take all of their points, and lead the next step', () => {
    const s = score({ ...BLANK, monthly: '1000' }, of({ type: 'deposit', assetId: 'bank', amount: '10000' }, { type: 'borrow', liabilityId: 'loan', accountId: 'bank', amount: '30000' }), f)!;
    expect(s.parts.find(p => p.key === 'debts')!.points).toBe(0); expect(s.step.part).toBe('debts');
  });
  test('hidden amounts stay hidden in the next step', () => expect(score({ ...BLANK, monthly: '15000' }, usual, formatter({ lang: 'en', base: 'EGP', rate: '1', hide: true }))!.step.text[1]).not.toMatch(/30,000/));
});

describe('target mix', () => {
  test('today’s split always adds up to 100', () => { const m = mixNow(usual); expect(m).toEqual({ cash: 59, gold: 41 }); });
  test('only whole shares that make 100 are kept', () => { expect(readMix({ gold: 40, cash: 60 })).toEqual({ gold: 40, cash: 60 }); expect(readMix({ gold: 40, cash: 50 })).toBeNull(); expect(readMix({ gold: 100.5, cash: -0.5 })).toBeNull(); expect(readMix(null)).toBeNull(); });
  test('shows how far each kind is and what moving back takes', () => {
    const gold = mixLines({ ...BLANK, mix: { gold: 50, cash: 50 } }, usual).find(l => l.category === 'gold')!;
    expect(gold.off).toBe(true); expect(gold.diff.toDecimalPlaces(1).toNumber()).toBe(-8.8); expect(gold.amount.toNumber()).toBe(9000);
  });
  test('an alert only when a kind is past the allowed drift, and every price is known', () => {
    expect(mixAlert({ ...BLANK, mix: { gold: 50, cash: 50 } }, usual)).toHaveLength(1); expect(mixAlert({ ...BLANK, mix: { gold: 40, cash: 60 } }, usual)).toEqual([]); expect(mixAlert(BLANK, usual)).toEqual([]);
    expect(mixAlert({ ...BLANK, mix: { gold: 50, cash: 50 } }, calculate(book({ type: 'deposit', assetId: 'bank', amount: '1' }, { type: 'open', assetId: 'gold', quantity: '8', cost: '1' }), {}))).toEqual([]);
  });
});

describe('cash or installments', () => {
  const offer = { cash: n(100000), down: n(0), installment: n('8884.88'), count: 12, every: 1, fees: n(0), earns: n(0) };
  test('finds the yearly rate behind the installments', () => {
    // 100,000 over 12 months at 1% a month is 8,884.88: 12.68% a year.
    const c = compare(offer)!; expect(c.rate).toBeCloseTo(12.68, 1); expect(c.extra.toNumber()).toBeCloseTo(6618.56, 2); expect(c.saves).toBe('cash');
  });
  test('money that earns more than the installments cost makes installments cheaper', () => { expect(compare({ ...offer, earns: n(24) })!.saves).toBe('installments'); expect(compare({ ...offer, earns: n('12.68') })!.saves).toBe('same'); });
  test('no interest has no rate, and counts the same as cash when money earns nothing', () => { const c = compare({ ...offer, installment: n(7500), down: n(10000) })!; expect(c.rate).toBeNull(); expect(c.extra.toNumber()).toBe(0); expect(c.saves).toBe('same'); });
  test('payments every three months keep their own rhythm', () => { const c = compare({ ...offer, installment: n(30000), count: 4, every: 3 })!; expect(c.months).toBe(12); expect(c.monthly.toNumber()).toBe(10000); });
  test('an offer without figures is not compared', () => { expect(compare({ ...offer, cash: n(0) })).toBeNull(); expect(compare({ ...offer, count: 0 })).toBeNull(); });
});
