// Sample data only. No figure here is a real price or a real person's money.
// Text pairs are [Arabic, English].

const TODAY = '2026-12-27';
const SAMPLE_PRICE = { gold21: 5000, silver999: 85, USD: 50 };
const LAST_SNAPSHOT = { date: '2026-11-30', netWorth: 4215000 };
const SNAPSHOTS = [3620, 3655, 3710, 3705, null, 3820, 3905, 3960, 4040, 4110, 4215].map(x => x && x * 1000);
const MONEY_IN = [3620, 3640, 3665, 3690, 3715, 3760, 3800, 3840, 3880, 3930, 3980].map(x => x * 1000);

const UNIT = {
  m2: ['متر مربع', 'm²'], g: ['جرام', 'g'], shares: ['سهم', 'shares'], units: ['وثيقة', 'units'],
  EGP: ['جنيه', 'EGP'], USD: ['دولار', 'USD'], EUR: ['يورو', 'EUR'], own: ['ملكية', 'owned'],
};

function sampleData() {
  const gold = [4000, 4080, 4150, 4200, 4280, 4360, 4420, 4500, 4600, 4750, 4880, 5000];
  const samplePrice = ['سعر تجريبي', 'Sample price'], typed = ['سعر كتبته أنت', 'A price you entered'];
  const at230 = ['آخر تحديث 2:30 م', 'Updated 2:30 PM'], yesterday = ['كتبت السعر إمبارح', 'You entered this price yesterday'];
  const assets = [
    { id: 'flat', c: 're', n: ['شقة سكنية', 'Apartment'], u: 'm2', price: 18500, pd: '2025-12-31', st: 'est', src: ['تقييمك أنت', 'Your own valuation'], h: [18500, 18500, 18500, 18500, ...Array(8).fill(20000)], note: ['القيمة دي تقدير، وسعر البيع الفعلي ممكن يختلف.', 'This value is an estimate. The real sale price may differ.'] },
    { id: 'gold-bars', c: 'gold', n: ['سبايك عيار 21', '21K gold bars'], u: 'g', price: 5000, pd: TODAY, st: 'ok', when: at230, src: samplePrice, h: gold },
    { id: 'gold-jewellery', c: 'gold', n: ['مشغولات عيار 21', '21K gold jewellery'], u: 'g', price: 5000, pd: TODAY, st: 'ok', when: at230, src: samplePrice, h: gold, note: ['المصنعية مش محسوبة، لأنها غالبًا مش بترجع عند البيع.', 'Making charges are left out, because you usually don’t get them back when you sell.'] },
    { id: 'bank-shares', c: 'stocks', n: ['أسهم بنك', 'Bank shares'], u: 'shares', price: 95, pd: '2026-12-26', st: 'man', when: yesterday, src: typed, h: [74, 76, 75, 79, 82, 80, 84, 86, 88, 90, 93, 95] },
    { id: 'telecom-shares', c: 'stocks', n: ['أسهم اتصالات', 'Telecom shares'], u: 'shares', price: 80, pd: '2026-12-26', st: 'man', when: yesterday, src: typed, h: [88, 87, 89, 86, 85, 87, 84, 83, 82, 84, 81, 80] },
    { id: 'money-fund', c: 'funds', n: ['صندوق نقدي', 'Money market fund'], u: 'units', price: 12.4, pd: '2026-12-24', st: 'old', when: ['آخر سعر من 3 أيام', 'Last price 3 days ago'], src: typed, h: [11, 11.1, 11.25, 11.4, 11.5, 11.65, 11.8, 11.9, 12, 12.15, 12.3, 12.4] },
    { id: 'bank-account', c: 'cash', ccy: 'EGP', n: ['حساب بنكي', 'Bank account'], u: 'EGP', st: 'ok', src: ['من معاملاتك', 'From your transactions'] },
    { id: 'home-cash', c: 'cash', ccy: 'EGP', n: ['كاش في البيت', 'Cash at home'], u: 'EGP', st: 'ok', src: ['من معاملاتك', 'From your transactions'] },
    { id: 'dollars', c: 'cash', ccy: 'USD', n: ['دولار أمريكي', 'US dollars'], u: 'USD', price: 50, pd: TODAY, st: 'ok', when: ['آخر تحديث 2:00 م', 'Updated 2:00 PM'], src: ['سعر صرف تجريبي', 'Sample exchange rate'], h: [47.6, 47.8, 48, 48.1, 48.4, 48.2, 48.7, 49, 49.2, 49.5, 49.8, 50] },
    { id: 'silver-bars', c: 'silver', n: ['سبايك فضة', 'Silver bars'], u: 'g', price: 85, pd: TODAY, st: 'ok', when: at230, src: samplePrice, h: [70, 71, 73, 72, 75, 77, 78, 80, 79, 82, 84, 85] },
  ];
  const debts = [
    { id: 'flat-instalments', n: ['أقساط الشقة', 'Apartment instalments'] },
    { id: 'car-loan', n: ['قرض العربية', 'Car loan'] },
  ];
  const tx = [
    { d: '2022-03-14', type: 'buy', a: 'flat', qty: 120, amt: 1900000 },
    { d: '2022-03-14', type: 'borrow', debt: 'flat-instalments', amt: 533000 },
    { d: '2025-01-20', type: 'buy', a: 'gold-bars', qty: 80, amt: 312000 },
    { d: '2025-02-03', type: 'buy', a: 'telecom-shares', qty: 3000, amt: 260000 },
    { d: '2025-11-12', type: 'buy', a: 'bank-shares', qty: 5000, amt: 375000 },
    { d: '2026-01-01', type: 'deposit', a: 'bank-account', amt: 221600 },
    { d: '2026-01-01', type: 'deposit', a: 'home-cash', amt: 15000 },
    { d: '2026-01-08', type: 'buy', a: 'money-fund', qty: 38709.68, amt: 440000 },
    { d: '2026-02-03', type: 'borrow', debt: 'car-loan', amt: 242500 },
    { d: '2026-05-20', type: 'value', a: 'flat', price: 20000 },
    { d: '2026-06-02', type: 'buy', a: 'dollars', qty: 2500, amt: 120500 },
    { d: '2026-06-10', type: 'buy', a: 'gold-bars', qty: 25, amt: 109000 },
    { d: '2026-08-05', type: 'buy', a: 'gold-jewellery', qty: 100, amt: 443000 },
    { d: '2026-09-15', type: 'buy', a: 'silver-bars', qty: 1000, amt: 80000 },
    { d: '2026-10-06', type: 'sell', a: 'bank-shares', qty: 1000, amt: 90000, fee: 300, acct: 'bank-account' },
    { d: '2026-11-20', type: 'transfer', a: 'bank-account', to: 'home-cash', amt: 10000 },
    { d: '2026-12-01', type: 'repay', debt: 'car-loan', amt: 12500, acct: 'bank-account' },
    { d: '2026-12-02', type: 'deposit', a: 'bank-account', amt: 60000 },
    { d: '2026-12-05', type: 'repay', debt: 'flat-instalments', amt: 13000, acct: 'bank-account' },
    { d: '2026-12-10', type: 'dividend', a: 'bank-shares', amt: 4200, acct: 'bank-account' },
    { d: '2026-12-14', type: 'buy', a: 'gold-bars', qty: 25, amt: 125000, acct: 'bank-account' },
  ].map((x, i) => ({ id: 's' + (i + 1), no: i + 1, sample: true, ...x }));
  return { version: 1, next: tx.length + 1, assets, debts, tx };
}

if (typeof module !== 'undefined') module.exports = { sampleData, TODAY, LAST_SNAPSHOT };
