import { describe, expect, test } from 'vitest';
import { challengeState, goalOf, type Challenge } from '@/lib/challenges';
import { hijri, monthsTo, nextYear, planState, readItems, season, type Plan, type PlanItem } from '@/lib/plans';

const item = (x: Partial<PlanItem>): PlanItem => ({ id: 'i', name: 'Item', planned: '0', paid: '0', last: null, payer: null, dueOn: null, ...x });
const plan = (x: Partial<Plan>): Plan => ({ id: 'p', kind: 'school', name: 'School', dueOn: null, saved: '0', mine: 'all', items: [], ...x });
const TODAY = '2026-12-28';

describe('planners', () => {
  test('an early term can ask for more each month than the last one', () => {
    // 30,000 in two months is 15,000 a month, while 60,000 over nine is under 7,000.
    const s = planState(plan({ items: [item({ planned: '30000', dueOn: '2027-02-28' }), item({ planned: '30000', dueOn: '2027-09-28' })] }), TODAY);
    expect([s.monthly!.toNumber(), s.months]).toEqual([15000, 9]);
  });
  test('what is set aside counts towards the earliest term first', () => { const s = planState(plan({ saved: '30000', items: [item({ planned: '30000', dueOn: '2027-02-28' }), item({ planned: '30000', dueOn: '2027-09-28' })] }), TODAY); expect(s.monthly!.toDecimalPlaces(2).toNumber()).toBe(3333.33); expect(s.toSave.toNumber()).toBe(30000); });
  test('a groom saves for his own part and half of what is shared', () => {
    const s = planState(plan({ kind: 'wedding', mine: 'groom', dueOn: '2027-12-28', items: [item({ planned: '100000', payer: 'groom', paid: '40000' }), item({ planned: '80000', payer: 'bride' }), item({ planned: '60000', payer: 'together' })] }), TODAY);
    expect([s.planned, s.paid, s.left, s.share, s.monthly!].map(Number)).toEqual([240000, 40000, 200000, 90000, 7500]); expect(s.payers.map(p => p.payer)).toEqual(['groom', 'bride', 'together']);
  });
  test('paying above the plan is counted apart, and a late item is named', () => { const s = planState(plan({ items: [item({ planned: '100', paid: '130' }), item({ name: 'Bus', planned: '50', dueOn: '2026-12-01' })] }), TODAY); expect(s.over.toNumber()).toBe(30); expect(s.late.map(x => x.name)).toEqual(['Bus']); expect(s.done).toBe(false); });
  test('whole months, and never less than one', () => { expect(monthsTo(TODAY, '2027-01-02')).toBe(1); expect(monthsTo(TODAY, '2027-03-28')).toBe(3); });
  test('next year starts from what was really spent', () => { const n = nextYear(plan({ kind: 'season', dueOn: '2026-03-20', saved: '9', items: [item({ planned: '1000', paid: '1200', dueOn: '2026-03-10' })] }), 'Next', '2027-03-09'); expect(n.saved).toBe('0'); expect(n.items[0]).toMatchObject({ planned: '1200', paid: '0', last: '1200', dueOn: '2027-02-27' }); });
  test('knows the next Ramadan and Eids', () => { const s = season(TODAY); expect(s).toEqual({ year: 1448, ramadan: '2027-02-08', fitr: '2027-03-09', adha: '2027-05-16' }); expect(hijri(s.ramadan)).toEqual({ year: 1448, month: 9, day: 1 }); expect(season('2027-02-20').ramadan).toBe(s.ramadan); });
  test('a stored list keeps only what makes sense', () => { expect(readItems([{ id: 'a', name: 'Hall', planned: '5', payer: 'nobody', dueOn: 'soon' }, { name: 'x' }, null, 7])).toEqual([item({ id: 'a', name: 'Hall', planned: '5' })]); expect(readItems('no')).toEqual([]); });
});

describe('savings challenges', () => {
  const c = (x: Partial<Challenge>): Challenge => ({ id: 'c', name: 'c', amount: '100', grows: false, weeks: 10, startsOn: '2026-12-07', done: [], ...x });
  test('a growing challenge adds one step a week', () => { expect(goalOf(c({ amount: '10', grows: true, weeks: 52 })).toNumber()).toBe(13780); expect(challengeState(c({ amount: '10', grows: true, done: [1, 3] }), TODAY).saved.toNumber()).toBe(40); });
  test('this week does not break the streak before it ends', () => { expect(challengeState(c({ done: [1, 2, 3] }), TODAY)).toMatchObject({ now: 4, streak: 3, missed: [] }); expect(challengeState(c({ done: [1, 2, 3, 4] }), TODAY).streak).toBe(4); });
  test('a missed week starts the streak again and keeps the best one', () => expect(challengeState(c({ done: [1, 2, 4] }), TODAY)).toMatchObject({ streak: 1, best: 2, missed: [3] }));
  test('before the start and after the end', () => { expect(challengeState(c({ startsOn: '2027-01-02' }), TODAY).now).toBe(0); expect(challengeState(c({ weeks: 2, done: [1, 2] }), TODAY)).toMatchObject({ over: true, finished: true, streak: 2 }); });
});
