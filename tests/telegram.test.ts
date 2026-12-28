import { describe, expect, test } from 'vitest';
import { prepareAsset, prepareTx } from '@/lib/entry';
import { fill, hear } from '@/lib/quick';
import { answerText, draftText, orderOf } from '@/lib/telegram';
import { MARKET, book } from './build';

describe('what a message to the bot is for', () => {
  test.each([['صافي ثروتي كام؟', 'net_worth'], ['ثروتي', 'net_worth'], ['what is my net worth', 'net_worth'], ['الدهب بكام؟', 'price'], ['عليّا كام؟', 'debts'], ['وصلت لفين في أهدافي؟', 'goals'], ['/worth', 'net_worth'], ['/worth@mahfazty_bot', 'net_worth']])('%s asks', (text, topic) => expect(orderOf(text)).toMatchObject({ do: 'ask', ask: { topic } }));
  test('a karat in a question is kept', () => { expect(orderOf('عيار 21 دهب بكام؟')).toEqual({ do: 'ask', ask: { topic: 'price', symbol: 'gold', karat: 21 } }); expect(orderOf('دهب 18 بكام')).toMatchObject({ ask: { karat: 18 } }); });
  test.each(['اشتريت 5 جرام دهب عيار 21 بـ 32 ألف', 'سحبت 500 جنيه من البنك', 'Bought 5 grams of 21 karat gold for 32,000', 'سعر الدهب بقى 6000'])('%s is an entry, never a question', text => expect(orderOf(text)).toEqual({ do: 'write', text }));
  test('commands', () => { expect(orderOf('/start Ab_c-9')).toEqual({ do: 'start', code: 'Ab_c-9' }); expect(orderOf('/start')).toEqual({ do: 'help' }); expect(orderOf('/stop')).toEqual({ do: 'stop' }); expect(orderOf('/drop table')).toEqual({ do: 'help' }); expect(orderOf('ممكن تعمل ايه؟')).toEqual({ do: 'help' }); });
});
describe('what the bot shows', () => {
  const p = book({ type: 'deposit', assetId: 'bank', amount: '60000' }), c = { portfolio: p, market: MARKET, today: '2026-12-28', lang: 'en' as const };
  test('a purchase is spelled out before it is saved', () => {
    const said = 'Bought 5 grams of 21 karat gold for 32,000 today', h = hear(said, c.today)!; expect(h.sure).toBe(true);
    const x = fill(h.heard, said, p, a => (a === 'bank' ? 1 : 0), c.today); if (x.form !== 'asset') throw new Error('expected an asset');
    const made = prepareAsset({ ...x.values, category: x.category }, { asset: 'a', tx: 't' }, c), text = draftText(made.tx!, made.asset, made.next!, 'en', {});
    expect(made.errors).toEqual({}); expect(text).toMatch(/new, gold/); expect(text).toMatch(/Quantity: 5\n/); expect(text).toMatch(/32,000/);
  });
  test('a withdrawal names the account', () => { const said = 'سحبت 500 جنيه', x = fill(hear(said, c.today)!.heard, said, p, a => (a === 'bank' ? 1 : 0), c.today); if (x.form !== 'tx') throw new Error('expected a transaction'); const made = prepareTx(x.values, { tx: 't', liability: 'l' }, c); expect(draftText(made.tx!, undefined, made.next!, 'en', { twin: true })).toMatch(/Withdrawal[\s\S]*bank[\s\S]*500[\s\S]*identical/); });
  test('hidden amounts are explained', () => expect(answerText({ title: 'Your net worth', big: '••••', rows: [], href: '/' }, 'en', true)).toMatch(/hidden/));
});
