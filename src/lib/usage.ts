// Which pages people open, as counts only. The address of a page is turned into one of these names in the browser, so
// nothing about what the page showed, or who opened it, is ever sent.
import { shiftDay, type Pair } from './i18n';

export const FEATURES: Record<string, Pair> = {
  overview: ['نظرة عامة', 'Overview'], assets: ['الأصول', 'Assets'], transactions: ['المعاملات', 'Transactions'], markets: ['الأسواق', 'Markets'], analytics: ['التحليلات', 'Analytics'], assistant: ['المساعد', 'Assistant'], tools: ['الأدوات', 'Tools'], alerts: ['التنبيهات', 'Alerts'], settings: ['الإعدادات', 'Settings'],
  checkup: ['كشف على فلوسك', 'Money check-up'], week: ['ملخص الأسبوع', 'Weekly summary'], year: ['حكاية السنة', 'Year in review'], inflation: ['العائد الحقيقي', 'Real return'], 'what-if': ['ماذا لو؟', 'What if?'], learn: ['اتعلّم', 'Learn'],
  goals: ['الأهداف', 'Goals'], plans: ['خطط المناسبات والمدارس', 'Wedding, school and Eid plans'], purchase: ['كاش ولا قسط؟', 'Cash or installments?'], challenges: ['تحديات التوفير', 'Savings challenges'], zakat: ['حاسبة الزكاة', 'Zakat calculator'],
  calendar: ['تقويم الفلوس', 'Money calendar'], debts: ['الأقساط والديون', 'Installments and debts'], owed: ['فلوس ليك عند حد', 'Money owed to you'], property: ['إيراد العقارات', 'Property income'], cars: ['العربية', 'Car'], prices: ['حدّث أسعارك', 'Update your prices'], 'price-alerts': ['تنبيهات الأسعار', 'Price alerts'],
  quick: ['إدخال سريع', 'Fast entry'], telegram: ['بوت تليجرام', 'Telegram bot'], import: ['استيراد من Excel', 'Import from Excel'], report: ['التقرير الشهري', 'Monthly report'], sharing: ['عرض العيلة', 'Family view'], legacy: ['ملف الورثة', 'Inheritance file'],
};
/** The feature a page belongs to: its first word, and nothing after it. */
export const featureOf = (path: string): string | null => { const k = path.split('/')[1] ?? ''; return Object.hasOwn(FEATURES, k) ? k : null; };
/** Weeks start on Saturday. */
export const weekOf = (d: string) => shiftDay(d, -((new Date(d).getUTCDay() + 1) % 7));
export interface Use { date: string; feature: string; opens: number; devices: number }
export interface UseRow { feature: string; name: Pair; opens: number; devices: number; /** Devices in the week before. */ before: number }
export function usageOf(list: Use[], week: string): UseRow[] {
  const sum = (from: string, k: string, what: 'opens' | 'devices') => list.filter(u => u.feature === k && weekOf(u.date) === from).reduce((s, u) => s + u[what], 0);
  return Object.entries(FEATURES).map(([feature, name]) => ({ feature, name, opens: sum(week, feature, 'opens'), devices: sum(week, feature, 'devices'), before: sum(shiftDay(week, -7), feature, 'devices') })).sort((a, b) => b.devices - a.devices || b.opens - a.opens);
}
