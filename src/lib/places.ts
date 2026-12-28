// Every page someone can go to, in one list: the menu, the tabs inside each section, the tools page and the search all read from here.
import type { IconName } from '@/components/icons';
import type { Pair } from './i18n';

export interface Place { href: string; icon: IconName; name: Pair; /** What the page answers. */ text: Pair; /** A shorter name for the tabs. */ tab?: Pair; /** Other words people look for it with. */ words?: string }
export interface Section { key: 'money' | 'follow' | 'plan' | 'more'; name: Pair; icon: IconName; /** Opens as the section's own page, with the rest as tabs beside it. */ tabs: boolean; places: Place[] }

export const HOME: Place = { href: '/overview', icon: 'home', name: ['الرئيسية', 'Home'], text: ['صافي ثروتك، والرسم، والخطوة الجاية', 'Your net worth, its chart and the next step'], words: 'نظرة عامة ثروة overview net worth' };
export const ASK: Place = { href: '/assistant', icon: 'chat', name: ['المساعد', 'Assistant'], text: ['اسأل عن فلوسك بكلامك', 'Ask about your money in your own words'], words: 'شات اسأل ذكاء chat ask ai' };
export const TOOLS: Place = { href: '/tools', icon: 'tools', name: ['كل الأدوات', 'All tools'], text: ['كل صفحات محفظتى في مكان واحد', 'Every page of Mahfazty in one place'], words: 'المزيد more' };
export const SETTINGS: Place = { href: '/settings', icon: 'settings', name: ['الإعدادات', 'Settings'], text: ['اللغة والمظهر والعملة وبياناتك', 'Language, theme, currency and your records'], words: 'خط كبير مريح بابا ماما large text comfort لغة مظهر داكن فاتح عملة اسم كلمة السر خروج حذف نسخة language dark light password sign out export delete' };

export const SECTIONS: Section[] = [
  { key: 'money', name: ['فلوسي', 'My money'], icon: 'assets', tabs: true, places: [
    { href: '/assets', icon: 'assets', name: ['الأصول', 'Assets'], text: ['كل اللي تملكه', 'Everything you own'], words: 'دهب ذهب فضة نقد شقة أسهم صناديق gold silver cash property shares funds' },
    { href: '/transactions', icon: 'moves', name: ['المعاملات', 'Transactions'], text: ['كل شرا وبيع وإيداع وسحب', 'Every buy, sale, deposit and withdrawal'], words: 'حركات سجل history' },
    { href: '/debts', icon: 'debt', name: ['الأقساط والديون', 'Installments and debts'], tab: ['اللي عليك', 'You owe'], text: ['بتدفع كام، وهتخلص إمتى', 'What you pay, and when it ends'], words: 'قرض قسط التزامات سداد loan liability' },
    { href: '/owed', icon: 'hand', name: ['فلوس ليك عند حد', 'Money owed to you'], tab: ['اللي ليك', 'Owed to you'], text: ['مين، وكام، وهيرجّعها إمتى', 'Who, how much, and when it is due'], words: 'سلف سلفة lent' },
    { href: '/calendar', icon: 'calendar', name: ['تقويم الفلوس', 'Money calendar'], tab: ['المواعيد', 'Dates'], text: ['اللي جاي لك وعليك، بمواعيده', 'What comes in and goes out, by date'], words: 'ميعاد تذكير reminder due' },
    { href: '/property', icon: 'building', name: ['إيراد العقارات', 'Property income'], tab: ['العقارات', 'Property'], text: ['الإيجار والمصاريف والعائد', 'Rent, costs and return'], words: 'ايجار شقة rent' },
    { href: '/cars', icon: 'car', name: ['العربية', 'Car'], text: ['قيمتها، والرخصة والتأمين والصيانة', 'Its value, licence, insurance and service'], words: 'سيارة رخصة تأمين' },
  ] },
  { key: 'follow', name: ['متابعة', 'Follow'], icon: 'analytics', tabs: true, places: [
    { href: '/analytics', icon: 'analytics', name: ['التحليلات', 'Analytics'], text: ['كسبان ولا خسران، ومن إيه', 'Up or down, and from what'], words: 'مكسب خسارة أداء gain loss profit performance' },
    { href: '/week', icon: 'history', name: ['ملخص الأسبوع', 'Weekly summary'], tab: ['الأسبوع', 'This week'], text: ['إيه اللي اتغير في ثروتك وليه', 'What changed in your wealth, and why'] },
    { href: '/markets', icon: 'markets', name: ['الأسواق', 'Markets'], tab: ['الأسعار', 'Prices'], text: ['سعر الدهب والعملات دلوقتي', 'Gold and currency prices now'], words: 'سعر الدهب الدولار اليورو gold dollar euro rate' },
    { href: '/checkup', icon: 'health', name: ['كشف على فلوسك', 'Money check-up'], tab: ['الكشف', 'Check-up'], text: ['درجتك، وصندوق الطوارئ، والتوزيع اللي عايزه', 'Your score, emergency fund and target split'], words: 'درجة طوارئ مصروف score emergency' },
    { href: '/inflation', icon: 'scale', name: ['العائد الحقيقي', 'Real return'], tab: ['بعد التضخم', 'After inflation'], text: ['مكسبك بعد التضخم', 'Your gain after inflation'], words: 'تضخم غلاء' },
    { href: '/year', icon: 'star', name: ['حكاية السنة', 'Year in review'], tab: ['السنة', 'The year'], text: ['سنتك في صورة تشاركها من غير مبالغ', 'Your year in a picture to share, without amounts'] },
    { href: '/price-alerts', icon: 'bell', name: ['تنبيهات الأسعار', 'Price alerts'], text: ['نبلغك لما السعر يوصل', 'Know when a price is reached'], words: 'تنبيه' },
  ] },
  { key: 'plan', name: ['تخطيط', 'Plan'], icon: 'target', tabs: true, places: [
    { href: '/goals', icon: 'target', name: ['الأهداف', 'Goals'], text: ['وصلت لفين في عربيتك أو شقتك', 'How close you are to a car or a home'], words: 'هدف تحويش save' },
    { href: '/plans', icon: 'fanous', name: ['فرح ومدارس ورمضان', 'Wedding, school and Eid'], tab: ['المناسبات', 'Occasions'], text: ['التكاليف، وتحوّش كام كل شهر', 'The costs, and what to save each month'], words: 'جواز جهاز مصاريف عيد ramadan' },
    { href: '/purchase', icon: 'cart', name: ['كاش ولا قسط؟', 'Cash or installments?'], tab: ['كاش ولا قسط؟', 'Compare'], text: ['قارن قبل العربية أو الشقة', 'Compare before a car or an apartment'], words: 'تقسيط مقارنة compare' },
    { href: '/challenges', icon: 'jar', name: ['تحديات التوفير', 'Savings challenges'], tab: ['التحديات', 'Challenges'], text: ['مبلغ صغير كل أسبوع ورا بعض', 'A small amount every week, in a row'], words: 'تحويش ادخار' },
    { href: '/zakat', icon: 'gift', name: ['حاسبة الزكاة', 'Zakat calculator'], tab: ['الزكاة', 'Zakat'], text: ['اللي عليك من دهبك وفلوسك', 'What is due on your gold and money'], words: 'نصاب nisab' },
    { href: '/what-if', icon: 'what', name: ['ماذا لو؟', 'What if?'], text: ['ثروتك لو الدهب أو الدولار اتحرك', 'Your wealth if gold or the dollar moves'], words: 'توقع تجربة' },
  ] },
  { key: 'more', name: ['سجّل وشارك واتعلّم', 'Record, share and learn'], icon: 'tools', tabs: false, places: [
    { href: '/quick', icon: 'quick', name: ['إدخال سريع', 'Fast entry'], text: ['جملة واحدة والبيانات تتملى', 'One sentence fills in the form'], words: 'صوت مايك voice' },
    { href: '/assets/new/savings', icon: 'bank', name: ['شهادة أو جمعية', 'Certificate or circle'], text: ['سجّلها وتابع مواعيدها', 'Record one and follow its dates'], words: 'بنك فايدة bank' },
    { href: '/import', icon: 'import', name: ['استيراد من Excel', 'Import from Excel'], text: ['كل أصولك مرة واحدة', 'All your assets at once'], words: 'اكسل ملف csv' },
    { href: '/prices', icon: 'refresh', name: ['حدّث أسعارك', 'Update your prices'], text: ['الأسهم والصناديق والعقار في صفحة واحدة', 'Shares, funds and property on one page'], words: 'سعر سهم' },
    { href: '/telegram', icon: 'plane', name: ['بوت تليجرام', 'Telegram bot'], text: ['سجّل واسأل من الشات', 'Record and ask from a chat'] },
    { href: '/report', icon: 'file', name: ['التقرير الشهري', 'Monthly report'], text: ['ملف PDF باللي اتغير', 'A PDF of what changed'], words: 'طباعة print' },
    { href: '/sharing', icon: 'family', name: ['عرض العيلة', 'Family view'], text: ['حد يشوف أصول تختارها', 'Let someone see assets you choose'], words: 'مشاركة share' },
    { href: '/legacy', icon: 'key', name: ['ملف الورثة', 'Inheritance file'], text: ['اللي بتملكه، والورق فين', 'What you own, and where the papers are'], words: 'ميراث وصية' },
    { href: '/learn', icon: 'learn', name: ['اتعلّم', 'Learn'], text: ['العيارات والشهادات والصناديق ببساطة', 'Karats, certificates and funds, simply'], words: 'شرح دروس lesson' },
  ] },
];
const EXTRA: Place[] = [
  { href: '/assets/new', icon: 'plus', name: ['أضف أصل', 'Add an asset'], text: ['دهب، نقد، شهادة، عقار، أسهم…', 'Gold, cash, certificate, property, shares…'], words: 'اضافة جديد new' },
  { href: '/transactions/new', icon: 'plus', name: ['سجّل معاملة', 'Record a transaction'], text: ['شرا، بيع، إيداع، سحب أو تحويل', 'Buy, sell, deposit, withdraw or transfer'], words: 'اضافة جديد بعت اشتريت new' },
  { href: '/alerts', icon: 'bell', name: ['التنبيهات', 'Alerts'], text: ['اللي محتاج منك حاجة', 'What needs something from you'] },
  { href: '/settings/security', icon: 'key', name: ['أمان الحساب', 'Account security'], text: ['الدخول بخطوتين والأجهزة', 'Two-step login and devices'], words: 'باسورد كود اجهزة 2fa' },
  { href: '/overview/edit', icon: 'home', name: ['رتّب الصفحة الرئيسية', 'Arrange the home page'], text: ['اختار الكروت اللي تظهر لك', 'Choose the cards you see'], words: 'كروت تخصيص customise' },
];
export const EVERYWHERE: Place[] = [HOME, ASK, ...SECTIONS.flatMap(s => s.places), ...EXTRA, SETTINGS, TOOLS];

const within = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
/** The section a page belongs to, following the most exact address, so a form inside “assets” is not taken for another section. */
export function sectionOf(path: string): Section | null {
  let best: Section | null = null, size = 0;
  for (const s of SECTIONS) for (const p of s.places) if (p.href.length > size && within(path, p.href)) { best = s; size = p.href.length; }
  // Adding a certificate starts from the assets, and prices typed by hand belong with the market's.
  return path.startsWith('/assets') ? SECTIONS[0]! : path === '/prices' ? SECTIONS[1]! : best;
}

/** Spelling that people mix up when they type Arabic quickly counts as the same. */
export const plain = (s: string) => s.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ذهب/g, 'دهب').replace(/[؟?!،,.«»"]/g, ' ').replace(/\s+/g, ' ').trim();
/** Names that start with the words come first, then names that hold them, then everything else about the page. */
export function find<T>(list: T[], typed: string, of: (x: T) => { names: readonly string[]; rest?: string }): T[] {
  const words = plain(typed).split(' ').filter(Boolean); if (!words.length) return [];
  const rank = (x: T) => {
    const { names, rest = '' } = of(x), clean = names.map(plain), all = `${clean.join(' ')} ${plain(rest)}`, holds = (w: string) => all.includes(w) || (w.startsWith('ال') && w.length > 4 && all.includes(w.slice(2)));
    if (!words.every(holds)) return 9;
    const whole = words.join(' '); return clean.some(n => n.startsWith(whole)) ? 0 : clean.some(n => n.includes(whole)) ? 1 : 2;
  };
  return list.map((x, i) => [x, rank(x), i] as const).filter(([, r]) => r < 9).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([x]) => x);
}
