import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { alreadyThere, dayText, decode, numberText, prepareRow, readCsv, readTable, template, valuesFrom, type Table } from '@/lib/import';
import { D } from '@/lib/ledger';
import type { Asset, Market } from '@/lib/types';

const at = '2026-12-27T10:00:00Z', price = (p: string) => ({ price: p, at, source: 'test', checkedAt: at }) as never, market = { gold: price('6000'), silver: price('75'), USD: price('50') } as Market, c = { market, today: '2026-12-27', lang: 'en' as const }, ids = { asset: 'a', tx: 't' };
const read = (text: string) => { const s = readTable(readCsv(text))!; return s.rows.map(r => valuesFrom(r, s.columns, 'stocks')); };

describe('files of assets', () => {
  test('separators, quotes and line endings', () => {
    expect(readCsv('\ufeffa,b\r\n"1,5","x ""y"""\r\n\r\n')).toEqual([['a', 'b'], ['1,5', 'x "y"']]);
    expect(readCsv('a;b\n1,5;2')).toEqual([['a', 'b'], ['1,5', '2']]);
    expect(readCsv('a\tb\n"two\nlines"\t2')).toEqual([['a', 'b'], ['two\nlines', '2']]);
  });
  test('Arabic saved by an older Excel is still read', () => { expect(decode(new Uint8Array([0xc7, 0xe1, 0xc7, 0xd3, 0xe3]))).toBe('الاسم'); expect(decode(new TextEncoder().encode('الاسم'))).toBe('الاسم'); });
  test('numbers are read or left for the person, never guessed', () => {
    expect([numberText('1,250,000.50'), numberText('٥٬٠٠٠ جنيه'), numberText('EGP 300'), numberText(0.1 + 0.2), numberText('12%')]).toEqual(['1250000.5', '5000', '300', '0.3', '12']);
    for (const x of ['1,5', '1.234,56', '-20', 'n/a']) expect(prepareRow({ category: 'cash', currency: 'EGP', quantity: numberText(x) }, ids, c).errors.quantity).toBeTruthy();
  });
  test('days come before months', () => { expect([dayText('05/03/2025'), dayText('3/15/2025'), dayText('2025-03-05'), dayText(new Date('2025-03-05T00:00:00Z')), dayText('٥/٣/٢٠٢٥'), dayText('31/02/2025'), dayText('soon')]).toEqual(['2025-03-05', '2025-03-15', '2025-03-05', '2025-03-05', '2025-03-05', '', '']); });
  test('headings are found under a title, in either language', () => {
    const [a] = read('My portfolio,,,\nSymbol,Shares,Average price,Market price\nABC,10,5,7\n');
    expect(a).toMatchObject({ category: 'stocks', name: 'ABC', quantity: '10', cost: '50', price: '7', currency: 'EGP' });
    const [b] = read('النوع,الوزن بالجرام,العيار,التكلفة,تاريخ الشراء\nدهب,10,عيار ٢١,40000,1/2/2025\n');
    expect(b).toMatchObject({ category: 'gold', quantity: '10', fineness: '875', cost: '40000', acquiredOn: '2025-02-01' });
    expect(readTable([['x']])).toBeNull();
  });
  test('a value for the whole holding gives the price of one', () => { expect(read('الاسم,الكمية,القيمة الحالية,التكلفة\nسهم,4,100,80\n')[0]).toMatchObject({ price: '25', cost: '80' }); });
  test('a row is held to the same rules as the form', () => {
    const [ok, noCost, yen, circle, odd, when] = read('النوع,الاسم,الكمية,العملة,دفعت كام,السعر,التاريخ\nأسهم,أ,10,EGP,100,12,\nأسهم,ب,10,,,12,\nأسهم,ج,10,JPY,100,12,\nجمعية,د,10,,100,12,\nكلام,هـ,10,,100,12,\nأسهم,و,10,,100,12,قريب\n').map(v => prepareRow(v, ids, c));
    expect(ok!.errors).toEqual({}); expect(ok!.after!.totalAssets.toFixed()).toBe('120');
    expect(noCost!.errors.cost).toBeTruthy(); expect(yen!.errors.currency).toBeTruthy(); expect(circle!.errors.category).toBeTruthy(); expect(odd!.errors.category).toBeTruthy(); expect(when!.errors.acquiredOn).toBeTruthy();
  });
  test('the example file goes through whole, in both languages', () => { for (const lang of ['ar', 'en'] as const) for (const v of read(template(lang))) expect([v.name, prepareRow(v, ids, c).errors]).toEqual([v.name, {}]); });
  test('what is there already is noticed', () => {
    const gold = { id: 'g', category: 'gold', name: 'x', unit: 'gram', fineness: '875.000', currency: 'EGP' } as Asset, cash = { id: 'c', category: 'cash', name: 'حساب التوفير', unit: 'money', currency: 'EGP' } as Asset, p = { assets: [gold, cash], liabilities: [], transactions: [] }, count = () => new D(10);
    expect(alreadyThere({ category: 'gold', quantity: '10', fineness: '875' }, p, count)).toBe(true); expect(alreadyThere({ category: 'gold', quantity: '11', fineness: '875' }, p, count)).toBe(false);
    expect(alreadyThere({ category: 'cash', name: 'حساب  التوفير', quantity: '3', currency: 'EGP' }, p, count)).toBe(true); expect(alreadyThere({ category: 'cash', name: 'حساب التوفير', quantity: '3', currency: 'USD' }, p, count)).toBe(false);
  });
  test('an Excel file is read with its dates and numbers', async () => {
    const { default: open } = await import('read-excel-file/universal-single-thread'), sheets = await open(new Uint8Array(readFileSync('e2e/holdings.xlsx'))), s = readTable(sheets[1]!.data as Table)!;
    expect(s.rows.map(r => valuesFrom(r, s.columns, 'other'))).toMatchObject([{ category: 'stocks', name: 'Test share', quantity: '150', cost: '1875', price: '14.1', acquiredOn: '2025-06-01' }, { category: 'funds', quantity: '0.3', cost: '300', currency: 'USD' }]);
  });
});
