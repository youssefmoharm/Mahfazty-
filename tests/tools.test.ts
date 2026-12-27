import { describe, expect, test } from 'vitest';
import { progress, shared, type Goal } from '@/lib/goals';
import { FOLLOW, alertName, isReached, priceMail, priceNow, reachedAlerts, type PriceAlert } from '@/lib/price-alerts';
import { D, calculate } from '@/lib/ledger';
import type { Asset, Portfolio } from '@/lib/types';
import { DEFAULTS, zakat, type ZakatRules } from '@/lib/zakat';
import { MARKET, book, type Short } from './build';

const TODAY = '2026-12-27';
const extra = (id: string, x: Partial<Asset>): Asset => ({ id, category: 'gold', name: id, unit: 'gram', currency: 'EGP', fineness: '875', form: null, kind: null, location: null, acquiredOn: null, priceMode: 'market', ...x });
const own = (assetId: string, quantity: string, x: Partial<Short> = {}): Short => ({ type: 'open', assetId, quantity, cost: '1', date: '2025-01-01', ...x });
const run = (rules: Partial<ZakatRules>, list: Short[], assets: Asset[] = [], market = MARKET) => { const b = book(...list), p: Portfolio = { ...b, assets: [...b.assets, ...assets] }; return zakat(p, calculate(p, market), market, { ...DEFAULTS, ...rules }, TODAY); };

// 85 g of 21K at 6000 pounds for pure gold is 446,250.
describe('zakat', () => {
  test('the threshold follows the chosen metal', () => {
    expect(run({}, []).nisab!.toFixed()).toBe('446250'); expect(run({ nisab: 'gold24' }, []).nisab!.toFixed()).toBe('510000'); expect(run({ nisab: 'silver' }, []).nisab!.toFixed()).toBe('53550');
    const none = run({}, [own('bank', '9000000')], [], {}); expect(none.nisab).toBeNull(); expect(none.due.toFixed()).toBe('0');
  });
  test('2.5% of everything once the threshold is met, and nothing just below it', () => {
    expect(run({}, [own('bank', '446250')]).due.toFixed()).toBe('11156.25'); expect(run({}, [own('bank', '446249.99')])).toMatchObject({ reached: false });
    expect(run({}, [own('bank', '446249.99')]).due.toFixed()).toBe('0'); expect(run({ year: 'solar' }, [own('bank', '1000000')]).due.toFixed()).toBe('25770');
  });
  test('debts come off first unless the person says otherwise', () => {
    const list = [own('bank', '1000000'), { type: 'borrow', liabilityId: 'loan', amount: '200000', date: '2025-01-01' } as Short];
    expect(run({}, list).due.toFixed()).toBe('20000'); expect(run({ debts: false }, list).due.toFixed()).toBe('25000');
    expect(run({}, [own('bank', '500000'), { type: 'borrow', liabilityId: 'loan', amount: '100000', date: '2025-01-01' }]).reached).toBe(false);
  });
  test('each asset waits for its own year', () => {
    const coin = extra('coin', { acquiredOn: '2026-06-01' }), list = [own('bank', '1000000'), own('coin', '100', { date: '2026-06-01' })], z = run({}, list, [coin]);
    expect(z.due.toFixed()).toBe('25000'); expect(z.next).toBe('2027-05-21'); expect(z.net.toFixed()).toBe('1525000');
    expect(run({ dates: 'together', since: '2025-06-01' }, list, [coin]).due.toFixed()).toBe('38125'); expect(run({ dates: 'together', since: '2026-06-01' }, list, [coin]).due.toFixed()).toBe('0');
    // A year is complete on its 354th day, not the day before.
    expect(run({ since: '2026-01-07' }, [own('bank', '1000000')]).due.toFixed()).toBe('25000'); expect(run({ since: '2026-01-08' }, [own('bank', '1000000')]).due.toFixed()).toBe('0');
  });
  test('worn jewellery and property are left out until the person counts them', () => {
    const ring = extra('ring', { form: 'jewellery' }), list = [own('ring', '100'), own('flat', '1', { price: '3000000' }), own('bank', '1000000')];
    expect(run({}, list, [ring]).wealth.toFixed()).toBe('1000000'); expect(run({ jewellery: true }, list, [ring]).wealth.toFixed()).toBe('1525000');
    expect(run({ picks: { flat: true, bank: false } }, list, [ring]).wealth.toFixed()).toBe('3000000');
  });
  test('a certificate can be taken as a tenth of its interest', () => {
    const cert = extra('cert', { category: 'savings', unit: 'money', fineness: null, form: 'certificate', priceMode: 'manual' }), list = [own('cert', '1000000', { price: '1' }), ...['2026-11-01', '2026-12-01', '2025-01-02'].map((date): Short => ({ type: 'interest', assetId: 'cert', accountId: null, amount: '20000', date }))];
    expect(run({}, list, [cert]).due.toFixed()).toBe('25000'); expect(run({ savings: 'income' }, list, [cert]).due.toFixed()).toBe('4000');
  });
});
describe('goals', () => {
  const goal = (x: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'car', target: '1000', currency: 'EGP', dueOn: null, assets: ['bank'], ...x }), of = (g: Goal, ...list: Short[]) => { const p = book(...list); return progress(g, calculate(p, MARKET), MARKET, TODAY); };
  test('count only the chosen assets', () => { const p = of(goal(), own('bank', '250'), own('home', '700')); expect(p.saved.toFixed()).toBe('250'); expect(p.percent!.toFixed()).toBe('25'); expect(p.left!.toFixed()).toBe('750'); expect(p.monthly).toBeNull(); });
  test('split what is left over the months that remain', () => { const p = of(goal({ dueOn: '2027-06-27' }), own('bank', '400')); expect(p.months).toBe(6); expect(p.monthly!.toFixed()).toBe('100'); });
  test('say when the date has passed and when the goal is met', () => { expect(of(goal({ dueOn: TODAY }), own('bank', '1')).late).toBe(true); const p = of(goal({ dueOn: TODAY }), own('bank', '5000')); expect([p.done, p.late, p.percent!.toFixed()]).toEqual([true, false, '100']); });
  test('follow a foreign target, and stay blank without its rate', () => { expect(of(goal({ currency: 'USD' }), own('bank', '5000')).percent!.toFixed()).toBe('10'); expect(of(goal({ currency: 'KWD' }), own('bank', '5000')).target).toBeNull(); });
  test('name money counted twice', () => expect([...shared([goal(), goal({ assets: ['bank', 'home'] })])]).toEqual(['bank']));
});
describe('price alerts', () => {
  const a = (x: Partial<PriceAlert> = {}): PriceAlert => ({ id: 'a', symbol: 'gold', fineness: '875.000', price: '5300', rises: true, reachedAt: null, reachedPrice: null, email: null, ...x });
  test('follow the chosen purity, in the chosen direction', () => {
    expect(priceNow(a(), MARKET)!.toFixed()).toBe('5250'); expect(priceNow(a({ symbol: 'USD', fineness: null }), MARKET)!.toFixed()).toBe('50'); expect(priceNow(a(), {})).toBeNull();
    expect([isReached(a(), new D('5299.99')), isReached(a(), new D(5300)), isReached(a({ rises: false }), new D(5300)), isReached(a({ rises: false }), new D(5301))]).toEqual([false, true, true, false]);
  });
  test('name what was followed, and stay quiet until it is reached', () => {
    expect(alertName(a())[1]).toBe('21K gold'); expect(new Set(FOLLOW.map(x => x.k)).size).toBe(FOLLOW.length); expect(reachedAlerts([a()])).toEqual([]); expect(reachedAlerts([a({ reachedAt: 'x', reachedPrice: '5310.5' })])[0]!.title[1]).toBe('21K gold reached 5,310.5 pounds');
  });
  test('the email says the price and nothing about the person', () => { const m = priceMail(a({ reachedPrice: '5310.5', email: 'mona@example.com' }), 'ar', 'https://x.test'); expect(m.subject).toBe('الدهب عيار 21 وصل 5,310.5 جنيه'); expect(m.text).toContain('https://x.test/price-alerts'); expect(m.html + m.text).not.toContain('mona'); });
});
