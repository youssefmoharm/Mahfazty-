import { counted, most, readCounts } from '@/lib/often';
import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { BLANK } from '@/lib/checkup';
import { calculate } from '@/lib/ledger';
import { EVERYWHERE, SECTIONS, find, sectionOf } from '@/lib/places';
import { steps } from '@/lib/steps';
import { MARKET, book } from './build';

const look = (typed: string) => find(EVERYWHERE, typed, p => ({ names: p.name, rest: `${p.text.join(' ')} ${p.words ?? ''}` })).map(p => p.href);
test('every place in the menus and the search is a real page, listed once', () => {
  for (const { href } of EVERYWHERE) expect(existsSync(`src/app/(app)${href === '/assets/new/savings' ? '/assets/new/savings' : href}/page.tsx`) || existsSync('src/app/(app)/assets/new/[category]/page.tsx') && href.startsWith('/assets/new/'), href).toBe(true);
  expect(new Set(EVERYWHERE.map(p => p.href)).size).toBe(EVERYWHERE.length);
});
test('the search forgives spelling, the article and the language', () => {
  expect(look('الزكاه')[0]).toBe('/zakat'); expect(look('الاهداف')[0]).toBe('/goals'); expect(look('ZAKAT')[0]).toBe('/zakat'); expect(look('سعر الذهب')).toContain('/markets'); expect(look('كلمة السر')).toContain('/settings'); expect(look('شهادة')).toContain('/assets/new/savings'); expect(look('  ')).toEqual([]); expect(look('زرافة')).toEqual([]);
  expect(find([{ n: 'ذهب عيار 21' }, { n: 'شقة المعادي' }], 'دهب', x => ({ names: [x.n] }))).toEqual([{ n: 'ذهب عيار 21' }]);
});
test('a page belongs to one section, also when it is further in', () => {
  const at = (p: string) => sectionOf(p)?.key ?? null; expect([at('/assets/1'), at('/assets/new/savings'), at('/transactions'), at('/prices'), at('/price-alerts'), at('/goals/new'), at('/quick'), at('/overview'), at('/settings')]).toEqual(['money', 'money', 'money', 'follow', 'follow', 'plan', 'more', null, null]);
  expect(SECTIONS.filter(s => s.tabs).every(s => s.places.every(p => sectionOf(p.href) === s))).toBe(true);
});
test('the next steps are ticked by the records themselves', () => {
  const one = calculate(book({ type: 'open', assetId: 'bank', quantity: '1000', date: '2026-01-01', price: '1' }), MARKET), two = calculate(book({ type: 'open', assetId: 'bank', quantity: '1000', date: '2026-01-01', price: '1' }, { type: 'open', assetId: 'gold', quantity: '1', cost: '5000', date: '2026-01-01', price: '5000' }), MARKET);
  const done = (x: Parameters<typeof steps>[0]) => steps(x).filter(s => s.done).map(s => s.key);
  expect(done({ totals: one, checkup: BLANK, goals: [] })).toEqual(['first']); expect(done({ totals: two, checkup: { ...BLANK, monthly: '9000' }, goals: [{ id: 'g', name: 'x', target: '1', currency: 'EGP', dueOn: null, assets: [] }] })).toEqual(['first', 'more', 'checkup', 'goal']);
});

describe('the tools opened most', () => {
  test('the usual ones show until there are visits, and one visit moves nothing', () => { const usual = most({}).map(p => p.href); expect(usual).toHaveLength(6); expect(most({ '/cars': 1 }).map(p => p.href)).toEqual(usual); });
  test('the most opened come first and nothing repeats', () => { const l = most({ '/cars': 9, '/zakat': 4, '/debts': 2 }).map(p => p.href); expect(l.slice(0, 3)).toEqual(['/cars', '/zakat', '/debts']); expect(new Set(l).size).toBe(6); });
  test('only a tool’s own page counts, and damaged counts are dropped', () => { expect(counted({}, '/goals')).toEqual({ '/goals': 1 }); expect(counted({}, '/goals/new')).toBeNull(); expect(counted({}, '/overview')).toBeNull(); for (const x of [null, 'x', '[]', '7', '{"/nope":4,"/goals":"a"}']) expect(readCounts(x)).toEqual({}); });
});
