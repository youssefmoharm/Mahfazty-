import { describe, expect, test } from 'vitest';
import { fill, hear, normal, readHeard, type Heard } from '@/lib/quick';
import type { Asset, Portfolio } from '@/lib/types';

const TODAY = '2026-12-27', h = (s: string) => hear(s, TODAY);
const asset = (id: string, category: Asset['category'], name: string, extra: Partial<Asset> = {}): Asset => ({ id, category, name, unit: category === 'cash' ? 'money' : category === 'gold' ? 'gram' : category === 'real_estate' ? 'own' : 'share', currency: 'EGP', fineness: null, form: null, kind: null, location: null, acquiredOn: null, priceMode: 'market', ...extra });
const p: Portfolio = { assets: [asset('save', 'cash', 'حساب التوفير'), asset('wallet', 'cash', 'المحفظة'), asset('usd', 'cash', 'دولارات', { currency: 'USD' }), asset('g21', 'gold', 'ذهب عيار 21 مشغولات', { fineness: '875.000' }), asset('g18', 'gold', 'ذهب عيار 18', { fineness: '750.000' }), asset('cib', 'stocks', 'CIB'), asset('flat', 'real_estate', 'شقة المعادي')], liabilities: [{ id: 'loan', name: 'قرض البنك', currency: 'EGP' }], transactions: [] };
const f = (s: string) => fill(h(s)!.heard, s, p, () => 1, TODAY);

describe('fast entry', () => {
  test('numbers in words, digits and Arabic digits', () => {
    const n = (s: string) => normal(s).filter(w => /^\d/.test(w));
    for (const [s, want] of [['٣٠ ألف', ['30000']], ['خمسة وعشرين ألف', ['25000']], ['30,000', ['30000']], ['2.5 مليون', ['2500000']], ['مليون ونص', ['1500000']], ['ألفين', ['2000']], ['تلاتين ألف وخمسمية', ['30500']], ['30k', ['30000']], ['مية وخمسين', ['150']], ['بتلاتين ألف', ['30000']], ['ألف جنيه', ['1000']], ['واحد وعشرين', ['21']], ['مليون و200 ألف', ['1200000']], ['5 ونص', ['5.5']]] as const) expect([s, n(s)]).toEqual([s, want]);
  });
  test('the sentence in the request, in both languages', () => {
    for (const s of ['bought 5 grams of 21k gold for 30,000', 'اشتريت 5 جرام دهب عيار 21 بـ 30,000', 'اشتريت خمسة جرام دهب عيار واحد وعشرين بتلاتين ألف جنيه', 'اشتريت ٥ جرام دهب عيار ٢١ ب٣٠ ألف', 'I bought 5g gold 21 karat for 30k'])
      expect([s, h(s)]).toMatchObject([s, { sure: true, heard: { action: 'buy', kind: 'gold', quantity: '5', karat: '21', amount: '30000' } }]);
  });
  test('speech as the provider writes it', () => {
    expect(h('اشتريت سبعة جرام، دهب، عيار، تمنتاشر، بأربعين ألف جنيه')).toMatchObject({ sure: true, heard: { action: 'buy', quantity: '7', karat: '18', amount: '40000' } });
    expect(h('بعت عشرة أسهم بتسعمية جنيه')).toMatchObject({ sure: true, heard: { action: 'sell', kind: 'stocks', quantity: '10', amount: '900' } });
    expect(h('I sold 10 shares for £900 yesterday.')).toMatchObject({ sure: true, heard: { action: 'sell', quantity: '10', amount: '900', currency: 'EGP', date: '2026-12-26' } });
    expect(h('I bought 20 grams of 18 karat gold for 95,000.')).toMatchObject({ sure: true, heard: { quantity: '20', karat: '18', amount: '95000' } });
  });
  test('dates are taken out before the money is read', () => {
    expect(h('سحبت 500 جنيه امبارح')!.heard).toMatchObject({ action: 'withdraw', amount: '500', date: '2026-12-26' });
    expect(h('اشتريت 5 جرام دهب عيار 21 ب 30000 يوم 5/3/2025')!.heard).toMatchObject({ amount: '30000', date: '2025-03-05' });
    expect(h('sold 10 shares of CIB for 900 on 5 march')!.heard).toMatchObject({ action: 'sell', quantity: '10', amount: '900', date: '2026-03-05' });
    expect(h('دفعت قسط القرض 5000 أول امبارح')!.heard).toMatchObject({ action: 'repay', amount: '5000', date: '2026-12-25' });
    expect(h('سحبت 300 يوم 30 ديسمبر')!.heard.date).toBe('2025-12-30');
  });
  test('anything left unexplained is not called sure', () => { for (const s of ['اشتريت دهب', 'اشتريت 5 جرام دهب', 'سحبت 500 و 700 و 900', 'اشتريت 100 سهم ب 5000']) expect([s, h(s)?.sure]).toEqual([s, false]); expect(h('أهلًا')).toBeNull(); });
  test('it lands on the right form, with the person’s own accounts', () => {
    expect(f('اشتريت 5 جرام دهب عيار 21 بـ 30,000 من التوفير')).toMatchObject({ form: 'asset', category: 'gold', unlinked: true, values: { quantity: '5', fineness: '875', cost: '30000', acquiredOn: TODAY } });
    expect(f('بعت 3 جرام دهب عيار 18 ب 15000 على التوفير')).toMatchObject({ form: 'tx', values: { type: 'sell', assetId: 'g18', quantity: '3', amount: '15000', accountId: 'save' } });
    expect(f('أودعت 5000 جنيه في المحفظة')).toMatchObject({ values: { type: 'deposit', assetId: 'wallet', amount: '5000' } });
    expect(f('حولت 1000 من المحفظة للتوفير')).toMatchObject({ values: { type: 'transfer', assetId: 'wallet', toAssetId: 'save', amount: '1000' } });
    expect(f('اشتريت 500 دولار بـ 24000')).toMatchObject({ values: { type: 'buy', assetId: 'usd', quantity: '500', amount: '24000', currency: 'EGP' } });
    expect(f('bought 10 shares of CIB at 80')).toMatchObject({ values: { type: 'buy', assetId: 'cib', quantity: '10', amount: '800' } });
    expect(f('اشتريت 100 سهم فوري ب 700')).toMatchObject({ form: 'asset', category: 'stocks', values: { name: 'فوري', quantity: '100', cost: '700', price: '7' } });
    expect(f('قبضت إيجار شقة المعادي 9000')).toMatchObject({ values: { type: 'dividend', assetId: 'flat', amount: '9000' } });
    expect(f('سددت 5000 من قرض البنك')).toMatchObject({ values: { type: 'repay', liabilityId: 'loan', amount: '5000' } });
    expect(f('سعر سهم CIB بقى 95')).toMatchObject({ values: { type: 'value', assetId: 'cib', price: '95' } });
    expect(f('اشتريت شقة التجمع ب 3 مليون')).toMatchObject({ form: 'asset', category: 'real_estate', values: { name: 'شقة التجمع', cost: '3000000', price: '3000000' } });
    expect(f('بعت 5 جرام فضة ب 300')).toEqual({ form: 'none', why: 'asset' });
  });
  test('a model’s answer is held to the same shape', () => {
    expect(readHeard({ action: 'buy', kind: 'gold', quantity: 5, karat: 21, amount: '30,000', date: '2027-01-01', extra: 'x', name: '' }, TODAY)).toEqual({ action: 'buy', kind: 'gold', quantity: '5', karat: '21', amount: '30000' } satisfies Heard);
    for (const x of [null, 'buy', { action: 'delete' }, []]) expect(readHeard(x, TODAY)).toBeNull();
  });
});
