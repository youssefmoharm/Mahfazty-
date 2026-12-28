// Every piece of text is a pair: [Egyptian Arabic, English].
import type { Asset, Category, Currency, TxType, Unit } from './types';

export type Lang = 'ar' | 'en';
export type Pair = readonly [string, string];
export const tr = (lang: Lang) => (p: Pair) => p[lang === 'ar' ? 0 : 1];
export type T = ReturnType<typeof tr>;

export const CATEGORY: Record<Category, Pair> = {
  real_estate: ['عقارات', 'Real estate'], gold: ['ذهب', 'Gold'], silver: ['فضة', 'Silver'], stocks: ['أسهم', 'Stocks'],
  funds: ['صناديق', 'Funds'], cash: ['نقد', 'Cash'], savings: ['شهادات وجمعيات', 'Certificates and circles'], lent: ['فلوس ليك عند حد', 'Money owed to you'], other: ['أصول تانية', 'Other'],
};
export const CURRENCY: Record<Currency, Pair> = {
  EGP: ['جنيه', 'EGP'], USD: ['دولار', 'USD'], EUR: ['يورو', 'EUR'], GBP: ['إسترليني', 'GBP'], SAR: ['ريال سعودي', 'SAR'], AED: ['درهم إماراتي', 'AED'], KWD: ['دينار كويتي', 'KWD'],
};
export const UNIT: Record<Exclude<Unit, 'money'>, Pair> = { gram: ['جرام', 'g'], share: ['سهم', 'shares'], unit: ['وثيقة', 'units'], own: ['ملكية', 'owned'] };
export const unitName = (a: Asset): Pair => (a.unit === 'money' ? CURRENCY[a.currency] : UNIT[a.unit]);

export const TYPE: Record<TxType, Pair> = {
  open: ['إضافة أصل', 'Asset added'], buy: ['شراء', 'Buy'], sell: ['بيع', 'Sell'], deposit: ['إيداع', 'Deposit'], withdraw: ['سحب', 'Withdrawal'], transfer: ['تحويل', 'Transfer'],
  dividend: ['توزيعات أرباح', 'Dividend'], interest: ['فوايد', 'Interest'], fee: ['مصاريف', 'Fees'], value: ['تحديث سعر أو تقييم', 'Price or valuation'],
  borrow: ['التزام جديد', 'New liability'], repay: ['سداد التزام', 'Repayment'],
};
export const priceName = (a: Asset): Pair => a.unit === 'gram' ? ['سعر الجرام', 'Price per gram'] : a.unit === 'share' ? ['سعر السهم', 'Price per share']
  : a.unit === 'unit' ? ['سعر الوثيقة', 'Price per unit'] : a.unit === 'own' ? ['القيمة الكاملة', 'Full value'] : ['سعر الصرف بالجنيه', 'Rate in pounds'];

export const PURITY = {
  gold: [['1000', ['عيار 24', '24K']], ['916.667', ['عيار 22', '22K']], ['875', ['عيار 21', '21K']], ['750', ['عيار 18', '18K']]],
  silver: [['999', ['999', '999']], ['925', ['925', '925']], ['900', ['900', '900']], ['800', ['800', '800']]],
} as const satisfies Record<string, readonly (readonly [string, Pair])[]>;
export const purityName = (a: Pick<Asset, 'category' | 'fineness'>): Pair | null =>
  a.category === 'gold' || a.category === 'silver' ? PURITY[a.category].find(p => Number(p[0]) === Number(a.fineness))?.[1] ?? [a.fineness!, a.fineness!] : null;
export const FORM: Record<string, Pair> = {
  bars: ['سبايك', 'Bars'], coins: ['جنيهات وعملات', 'Coins'], jewellery: ['مشغولات', 'Jewellery'],
  home: ['سكني', 'Residential'], shop: ['تجاري', 'Commercial'], land: ['أرض', 'Land'], other: ['نوع تاني', 'Other'],
  certificate: ['شهادة ادخار', 'Bank certificate'], circle: ['جمعية', 'Savings circle'],
};
export const formsOf = (c: Category) => (c === 'gold' || c === 'silver' ? ['bars', 'coins', 'jewellery'] : c === 'real_estate' ? ['home', 'shop', 'land', 'other'] : []);

const MONTHS: Record<Lang, string[]> = {
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
export function dateText(d: string, lang: Lang): string {
  const [y, m, n] = d.slice(0, 10).split('-').map(Number) as [number, number, number], name = MONTHS[lang][m - 1]!;
  return lang === 'ar' ? `${n} ${name} ${y}` : `${name.slice(0, 3)} ${n}, ${y}`;
}
export const monthText = (m: string, lang: Lang) => `${MONTHS[lang][Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

/** Today in Cairo, whatever the server's clock is set to. */
/** A date with its time in Cairo, for prices and backups. */
export const momentText = (x: string | Date, lang: Lang) => `${dateText(cairoDay(new Date(x)), lang)}${lang === 'ar' ? '، ' : ', '}${new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' }).format(new Date(x)).replace(/\sAM$/, lang === 'ar' ? ' ص' : ' AM').replace(/\sPM$/, lang === 'ar' ? ' م' : ' PM')}`;
export const today = (now = new Date()) => cairoDay(now);
export const cairoDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
/** Arabic counts change the word: one month, two months, 3 to 10 months, and singular again after ten. */
export const counted = (n: number, one: string, two: string, few: string, en: string, many = `${en}s`): Pair => [n === 1 ? one : n === 2 ? two : `${n} ${n >= 3 && n <= 10 ? few : one}`, `${n} ${n === 1 ? en : many}`];
export const monthsText = (n: number) => counted(n, 'شهر', 'شهرين', 'شهور', 'month');
export const weeksText = (n: number) => counted(n, 'أسبوع', 'أسبوعين', 'أسابيع', 'week');
export const daysText = (n: number) => counted(n, 'يوم', 'يومين', 'أيام', 'day');
export const shiftDay = (d: string, days: number) => new Date(Date.parse(d) + days * 864e5).toISOString().slice(0, 10);

/** Shown before anyone saves anything, and stored word for word with the date they agreed. */
export const CONSENT: Pair = [
  'موافق إن محفظتى تحفظ البيانات المالية اللي بكتبها، زي الأصول والالتزامات والمعاملات، عشان تحسب ثروتي وتعرضها لي أنا بس. البيانات بتتحفظ على خوادم في ألمانيا، برّه مصر. أقدر أنزّل نسخة منها أو أمسحها كلها في أي وقت من الإعدادات.',
  'I agree that Mahfazty stores the financial records I enter, such as assets, liabilities and transactions, to work out my wealth and show it to me only. The records are kept on servers in Germany, outside Egypt. I can download a copy or delete everything at any time from Settings.',
];

