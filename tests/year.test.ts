import { describe, expect, test } from 'vitest';
import { formatter } from '@/lib/format';
import { calculate, snapshot } from '@/lib/ledger';
import { LESSONS } from '@/lib/learn';
import { FEATURES, featureOf, usageOf, weekOf } from '@/lib/usage';
import { storyOf, yearsOf } from '@/lib/year';
import { MARKET, book } from './build';

describe('year in review', () => {
  const p = book({ type: 'deposit', assetId: 'bank', amount: '100000', date: '2025-12-20' }, { type: 'deposit', assetId: 'bank', amount: '20000', date: '2026-03-02' }, { type: 'deposit', assetId: 'bank', amount: '5000', date: '2026-06-02' });
  const upTo = (d: string) => ({ ...p, transactions: p.transactions.filter(x => x.date <= d) }), days = ['2025-12-31', '2026-06-30', '2026-12-28'].map(d => snapshot(upTo(d), MARKET, d));
  const story = (hide = false) => storyOf(2026, { snapshots: days, portfolio: p, totals: calculate(p, MARKET), goalsReached: 1, challenges: [], today: '2026-12-28' }, formatter({ lang: 'en', base: 'EGP', rate: '1', hide }))!;
  test('tells the year in shares and counts, never in amounts', () => {
    const s = story(); expect(s.whole).toBe(true); expect(s.facts.find(x => x.key === 'growth')!.big).toBe('+25%'); expect(s.facts.find(x => x.key === 'mine')!.big).toBe('100%'); expect(s.facts.find(x => x.key === 'best')!.big).toBe('March');
    const said = s.facts.map(x => `${x.big} ${x.text.join(' ')}`).join(' '); expect(said).not.toMatch(/\d{4,}|\d,\d{3}/);
  });
  test('one day alone is not a story', () => expect(storyOf(2026, { snapshots: [days[2]!], portfolio: p, totals: calculate(p, MARKET), goalsReached: 0, challenges: [], today: '2026-12-28' }, formatter({ lang: 'en', base: 'EGP', rate: '1', hide: false }))).toBeNull());
  test('years come newest first', () => expect(yearsOf(days, '2026-12-28')).toEqual([2026, 2025]));
});
describe('usage counts', () => {
  test('a path becomes a page’s name, and never carries a record’s id', () => { expect(featureOf('/assets/0f2b')).toBe('assets'); expect(featureOf('/nothing')).toBeNull(); expect(featureOf('/constructor')).toBeNull(); for (const k of Object.keys(FEATURES)) expect(k).toMatch(/^[a-z-]{2,30}$/); });
  test('weeks start on Saturday', () => { expect(weekOf('2026-12-26')).toBe('2026-12-26'); expect(weekOf('2026-12-25')).toBe('2026-12-19'); });
  test('adds up a week and compares it with the one before', () => { const row = usageOf([{ date: '2026-12-26', feature: 'zakat', opens: 3, devices: 2 }, { date: '2026-12-28', feature: 'zakat', opens: 1, devices: 1 }, { date: '2026-12-20', feature: 'zakat', opens: 9, devices: 5 }], '2026-12-26').find(r => r.feature === 'zakat')!; expect(row).toMatchObject({ opens: 4, devices: 3, before: 5 }); });
});
test('every lesson is written in both languages, with a page to try', () => { expect(new Set(LESSONS.map(l => l.slug)).size).toBe(LESSONS.length); for (const l of LESSONS) { expect(l.try.href).toMatch(/^\//); for (const p of l.parts) for (const [ar, en] of p.body) { expect(ar).toMatch(/[ء-ي]/); expect(en).not.toMatch(/[ء-ي]/); } } });
