import { describe, expect, test } from 'vitest';
import { D } from '@/lib/ledger';
import { calendarFile, debtState, events, payEarly, payoff, reminderDays, rentOn, rentState, scheduleAlerts, type DebtPlan, type Lease, type Reminder } from '@/lib/schedule';
import { addMonths } from '@/lib/savings';
import { book } from './build';

const TODAY = '2026-12-27', at = (i: number) => addMonths('2027-01-01', i), none = { certificates: [], circles: [] };
const plan = (x: Partial<DebtPlan> = {}): DebtPlan => ({ liabilityId: 'loan', installment: '1000', rate: '0', earlyFee: '0', startsOn: '2026-10-01', ...x });
const lease = (x: Partial<Lease> = {}): Lease => ({ assetId: 'flat', rent: '5000', every: 1, increase: '10', startsOn: '2026-01-05', endsOn: null, createdOn: '2026-11-01', ...x });
const borrow = { type: 'borrow' as const, liabilityId: 'loan', amount: '12000', date: '2026-09-01' }, repay = (date: string) => ({ type: 'repay' as const, liabilityId: 'loan', amount: '1000', date });

describe('paying a debt back', () => {
  test('with no interest, the balance divided by the installment, and a smaller last payment', () => { const r = payoff(new D(2500), 0, 1000, at)!; expect(r.map(x => x.pay.toFixed())).toEqual(['1000', '1000', '500']); expect(r[2]!.date).toBe('2027-03-01'); expect(r[2]!.left.isZero()).toBe(true); });
  test('with interest on what is left', () => { const r = payoff(new D(100000), 24, 9456, at)!; expect(r).toHaveLength(12); expect(r[0]).toMatchObject({}); expect(r[0]!.interest.toFixed()).toBe('2000'); expect(r[0]!.principal.toFixed()).toBe('7456'); expect(r[1]!.interest.toFixed()).toBe('1850.88'); expect(r.reduce((s, x) => s.plus(x.principal), new D(0)).toFixed()).toBe('100000'); });
  test('an installment that only covers the interest never ends', () => { expect(payoff(new D(100000), 24, 2000, at)).toBeNull(); expect(payoff(new D(100000), 0, 1, at)).toBeNull(); });
  test('a payment counts for its month when made up to two weeks early, and missed months are late', () => {
    const s = debtState(plan(), book(borrow, repay('2026-09-20'), repay('2026-11-03')), new D(10000), TODAY); expect(s.late).toEqual(['2026-12-01']); expect(s.next).toBe('2027-01-01'); expect(s.rows).toHaveLength(10); expect(s.rows![0]!.date).toBe('2026-12-01'); expect(s.endsOn).toBe('2027-09-01');
    expect(debtState(plan(), book(borrow, repay('2026-10-01'), repay('2026-11-01'), repay('2026-12-20')), new D(9000), TODAY).next).toBe('2027-02-01');
  });
  test('installments from before the debt was written down are not late', () => { const s = debtState(plan({ startsOn: '2026-03-01' }), book({ ...borrow, date: '2026-12-10' }), new D(12000), TODAY); expect(s.late).toEqual([]); expect(s.next).toBe('2027-01-01'); });
  test('a paid debt has nothing ahead', () => { expect(debtState(plan(), book(borrow), new D(0), TODAY)).toMatchObject({ late: [], next: null, rows: [], endsOn: null }); });
  test('paying early saves interest, and the fee comes off that', () => {
    const d = plan({ rate: '24', installment: '1200', startsOn: '2027-01-01' }), s = debtState(d, book(borrow), new D(12000), TODAY), more = payEarly(d, s, 600, 0)!, all = payEarly({ ...d, earlyFee: '5' }, s, 0, 99999)!;
    expect(more.months).toBeGreaterThan(3); expect(more.saved.gt(0)).toBe(true); expect(all.months).toBe(s.rows!.length); expect(all.saved.toFixed()).toBe(s.interest.minus(600).toFixed());
    const free = plan({ startsOn: '2027-01-01' }), z = debtState(free, book(borrow), new D(12000), TODAY); expect(payEarly(free, z, 0, 3000)).toMatchObject({ months: 3 }); expect(payEarly(free, z, 0, 3000)!.saved.isZero()).toBe(true); expect(payEarly({ ...free, earlyFee: '2' }, z, 0, 3000)!.saved.toFixed()).toBe('-60');
  });
});
describe('rent', () => {
  test('goes up once a year, on top of the last rise', () => { const l = lease(); expect([0, 11, 12, 24].map(n => rentOn(l, n).toFixed())).toEqual(['5000', '5000', '5500', '6050']); expect(rentOn(lease({ every: 3 }), 4).toFixed()).toBe('5500'); });
  test('is late only from the day it was added here, and stops at the end of the lease', () => {
    const got = (date: string) => ({ type: 'dividend' as const, assetId: 'flat', amount: '5000', date }), s = rentState(lease(), book(got('2026-12-06')), TODAY); expect(s.late.map(x => x.date)).toEqual(['2026-11-05']); expect(s.next).toMatchObject({ date: '2027-01-05' }); expect(s.next!.amount.toFixed()).toBe('5500'); expect(s.year.toFixed()).toBe('66000');
    expect(rentState(lease({ endsOn: '2027-02-05' }), book(), TODAY).year.toFixed()).toBe('5500');
  });
});
describe('the calendar', () => {
  const own = (x: Partial<Reminder> = {}): Reminder => ({ id: 'r1', title: 'Car licence', onDate: '2026-12-01', every: 12, amount: '900', doneUntil: null, ...x });
  test('a reminder waits until it is dealt with, then comes back in its time', () => { expect(reminderDays(own(), TODAY, '2028-01-01')).toEqual({ due: '2026-12-01', coming: ['2027-12-01'] }); expect(reminderDays(own({ doneUntil: '2026-12-01' }), TODAY, '2028-01-01').due).toBeNull(); expect(reminderDays(own({ every: 0, doneUntil: '2026-12-01' }), TODAY, '2028-01-01')).toEqual({ due: null, coming: [] }); });
  const p = book(borrow, repay('2026-10-01'), { type: 'open', assetId: 'flat', quantity: '1', price: '1000000', date: '2025-01-01' }), list = events({ debts: [plan()], leases: [lease()], reminders: [own()] }, none, p, () => new D(11000), TODAY, '2027-02-28');
  test('shows everything in order, late first by its date, with a way to record it', () => {
    expect(list.map(e => `${e.date} ${e.kind}${e.late ? '!' : ''}`)).toEqual(['2026-11-01 debt!', '2026-11-05 rent!', '2026-12-01 debt!', '2026-12-01 own!', '2026-12-05 rent!', '2027-01-01 debt', '2027-01-05 rent', '2027-02-01 debt', '2027-02-05 rent']);
    expect(list[0]!.record).toBe('/transactions/new?type=repay&debt=loan&amount=1000&date=2026-11-01'); expect(list[1]!.record).toContain('type=dividend&asset=flat&amount=5000'); expect(new Set(list.map(e => e.key)).size).toBe(list.length);
  });
  test('alerts say each thing once, and leave far days alone', () => { const a = scheduleAlerts(list, TODAY); expect(a.map(x => [x.title[1], x.tone])).toEqual([['loan installment', 'warning'], ['flat rent', 'warning'], ['Car licence', 'information']]); });
  test('loans, car dates and plan items join in, and say nothing once they are settled', () => {
    const lent = { ...book().assets[0]!, id: 'ali', name: 'Ali', category: 'lent' as const }, more = { ...p, assets: [...p.assets, lent], transactions: [...p.transactions, ...book({ type: 'open', assetId: 'ali', quantity: '700', date: '2026-10-01' }).transactions] };
    const s = { debts: [], leases: [], reminders: [], owed: [{ assetId: 'ali', dueOn: '2027-01-02' }], cars: [{ assetId: 'flat', licenceOn: '2026-12-20', insuranceOn: null, servicedOn: '2026-07-10', serviceEvery: 6 }], plans: [{ id: 'w', kind: 'wedding' as const, name: 'Wedding', dueOn: null, saved: '0', mine: 'all' as const, items: [{ id: 'h', name: 'Hall', planned: '900', paid: '100', last: null, payer: null, dueOn: '2027-01-20' }, { id: 'd', name: 'Dress', planned: '50', paid: '50', last: null, payer: null, dueOn: '2027-01-21' }] }] };
    const got = events(s, none, more, () => new D(0), TODAY, '2027-02-28'); expect(got.map(e => [e.date, e.kind, e.late, e.amount && Number(e.amount)])).toEqual([['2026-12-20', 'car', true, null], ['2027-01-02', 'owed', false, 700], ['2027-01-10', 'car', false, null], ['2027-01-20', 'plan', false, 800]]);
    expect(got.map(e => e.href)).toEqual(['/cars#flat', '/owed/ali', '/cars#flat', '/plans/w']); expect(events({ ...s, cars: [], plans: [] }, none, { ...more, transactions: [...more.transactions, ...book({ type: 'sell', assetId: 'ali', quantity: '700', amount: '700', date: '2026-11-01' }).transactions] }, () => new D(0), TODAY, '2027-02-28')).toEqual([]);
  });
  test('the phone file hides amounts unless asked, and folds long Arabic lines whole', () => {
    const long = [{ ...list[0]!, title: ['قسط '.repeat(30), 'x'] as [string, string] }], f = calendarFile(list, 'en', false); expect(f).toContain('BEGIN:VEVENT'); expect(f).toContain('DTSTART;VALUE=DATE:20270105'); expect(f).not.toContain('5500'); expect(calendarFile(list, 'en', true)).toContain('5500 EGP');
    const a = calendarFile(long, 'ar', true); expect(a).not.toContain('\ufffd'); for (const l of a.split('\r\n')) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75); expect(a.replaceAll('\r\n ', '')).toContain('قسط '.repeat(30).trim());
  });
});
