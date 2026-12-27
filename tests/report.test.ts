import { writeFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import { snapshot } from '@/lib/ledger';
import { asMarket, monthReport, monthsOf, reportAlert } from '@/lib/report';
import type { Snapshot } from '@/lib/types';
import { MARKET, book, type Short } from './build';

const TODAY = '2026-12-27', prices = (gold: string) => ({ gold, silver: '90', USD: '50', EUR: '54.2' });
const list: Short[] = [
  { type: 'open', assetId: 'bank', quantity: '100000', date: '2026-10-01' }, { type: 'open', assetId: 'gold', quantity: '100', cost: '400000', date: '2026-10-01' },
  { type: 'deposit', assetId: 'bank', amount: '20000', date: '2026-12-05' }, { type: 'borrow', liabilityId: 'loan', accountId: 'bank', amount: '10000', date: '2026-12-10' }, { type: 'transfer', assetId: 'bank', toAssetId: 'home', amount: '500', date: '2026-12-11' },
  { type: 'withdraw', assetId: 'bank', amount: '999', date: '2026-12-12', deletedAt: '2026-12-13T00:00:00Z' },
];
const p = book(...list), day = (date: string, gold: string): Snapshot => snapshot(p, asMarket(prices(gold), date), date), days = [day('2026-11-28', '5000'), day('2026-11-30', '5200'), ...Array.from({ length: 26 }, (_, i) => day(`2026-12-${String(i + 1).padStart(2, '0')}`, String(5200 + i * 30)))];

vi.mock('@/server/book', () => ({ openBook: async () => ({ person: { profile: { base: 'EGP' } }, portfolio: { ...p, assets: p.assets.map(a => ({ ...a, name: a.id === 'gold' ? 'ذهب عيار 21 (سبائك) BTC 10%' : a.id === 'bank' ? 'حساب البنك الأهلي 😀' : a.name })) }, snapshots: days, market: MARKET, today: TODAY }) }));

describe('the monthly report', () => {
  test('splits what changed into money added and everything else', () => {
    const r = monthReport(p, days, MARKET, '2026-12', TODAY)!;
    expect([r.ongoing, r.start!.date, r.end.date]).toEqual([true, '2026-11-30', TODAY]);
    // 100 g of 21K gold went from 5,200 to 6,000 a pure gram: 70,000. The loan changes nothing.
    expect([r.change, r.added, r.rest].map(x => x!.toFixed())).toEqual(['90000', '20000', '70000']);
    expect(r.lines.map(l => [l.asset.id, l.start!.toFixed(), l.end!.toFixed()])).toEqual([['gold', '455000', '525000'], ['bank', '100000', '129500'], ['home', '0', '500']]);
    expect(r.debts.map(d => [d.name, d.start!.toFixed(), d.end!.toFixed()])).toEqual([['loan', '0', '10000']]);
    expect(r.transactions.map(x => x.type)).toEqual(['deposit', 'borrow', 'transfer']);
  });
  test('a finished month uses its own last day, and never a day from another month', () => {
    const r = monthReport(p, days, MARKET, '2026-11', TODAY)!; expect([r.start!.date, r.end.date, r.change!.toFixed()]).toEqual(['2026-11-28', '2026-11-30', '17500']);
    expect(monthReport(p, days, MARKET, '2026-10', TODAY)).toBeNull(); expect(monthReport(p, days.slice(0, 2), MARKET, '2026-12', '2027-01-20')).toBeNull();
  });
  test('without an earlier day, or with a price missing, there is no comparison', () => {
    expect(monthReport(p, [], MARKET, '2026-12', TODAY)).toMatchObject({ start: null, change: null }); expect(monthReport(p, days, { USD: MARKET.USD! }, '2026-12', TODAY)!.change).toBeNull();
  });
  test('lists months, and says when last month is ready', () => { expect(monthsOf(days, TODAY)).toEqual(['2026-12', '2026-11']); expect(reportAlert(days, '2026-12-03')).toHaveLength(1); expect(reportAlert(days, '2026-12-08')).toEqual([]); expect(reportAlert([], '2026-12-03')).toEqual([]); });
  test('draws in both languages', async () => {
    const { reportPdf } = await import('@/server/report');
    for (const lang of ['ar', 'en'] as const) { const pdf = (await reportPdf('2026-12', lang))!; expect(pdf.subarray(0, 5).toString()).toBe('%PDF-'); expect(pdf.length).toBeLessThan(400_000); if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/unit-${lang}.pdf`, pdf); }
    expect(await reportPdf('2020-01', 'ar')).toBeNull();
  });
});
