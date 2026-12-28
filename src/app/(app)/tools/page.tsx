import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon, type IconName } from '@/components/icons';
import { MorePages } from '@/components/nav';
import type { Pair } from '@/lib/i18n';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';

export const metadata: Metadata = { title: 'الأدوات' };
/** Grouped by the question each tool answers. */
const TOOLS: [Pair, [string, IconName, Pair, Pair][]][] = [
  [['اطمن وافهم', 'Check and understand'], [
    ['/checkup', 'health', ['كشف على فلوسك', 'Money check-up'], ['درجتك، وصندوق الطوارئ، والتوزيع اللي عايزه', 'Your score, emergency fund and target split']],
    ['/week', 'history', ['ملخص الأسبوع', 'Weekly summary'], ['إيه اللي اتغير في ثروتك وليه', 'What changed in your wealth, and why']],
    ['/year', 'star', ['حكاية السنة', 'Year in review'], ['سنتك في صورة تشاركها من غير مبالغ', 'Your year in a picture to share, without amounts']],
    ['/inflation', 'scale', ['العائد الحقيقي', 'Real return'], ['مكسبك بعد التضخم', 'Your gain after inflation']],
    ['/what-if', 'what', ['ماذا لو؟', 'What if?'], ['ثروتك لو الدهب أو الدولار اتحرك', 'Your wealth if gold or the dollar moves']],
    ['/learn', 'learn', ['اتعلّم', 'Learn'], ['العيارات والشهادات والصناديق ببساطة', 'Karats, certificates and funds, simply']]]],
  [['خطّط وحوّش', 'Plan and save'], [
    ['/goals', 'target', ['الأهداف', 'Goals'], ['وصلت لفين في عربيتك أو شقتك', 'How close you are to a car or a home']],
    ['/plans', 'rings', ['فرح ومدارس ورمضان', 'Wedding, school and Eid'], ['التكاليف، وتحوّش كام كل شهر', 'The costs, and what to save each month']],
    ['/purchase', 'cart', ['كاش ولا قسط؟', 'Cash or installments?'], ['قارن قبل العربية أو الشقة', 'Compare before a car or an apartment']],
    ['/challenges', 'flame', ['تحديات التوفير', 'Savings challenges'], ['مبلغ صغير كل أسبوع ورا بعض', 'A small amount every week, in a row']],
    ['/zakat', 'hand', ['حاسبة الزكاة', 'Zakat calculator'], ['اللي عليك من دهبك وفلوسك', 'What is due on your gold and money']]]],
  [['ليك وعليك', 'Yours and owed'], [
    ['/calendar', 'calendar', ['تقويم الفلوس', 'Money calendar'], ['اللي جاي لك وعليك، بمواعيده', 'What comes in and goes out, by date']],
    ['/owed', 'moves', ['فلوس ليك عند حد', 'Money owed to you'], ['مين، وكام، وهيرجّعها إمتى', 'Who, how much, and when it is due']],
    ['/debts', 'debt', ['الأقساط والديون', 'Installments and debts'], ['بتدفع كام، وهتخلص إمتى', 'What you pay, and when it ends']],
    ['/assets/new/savings', 'bank', ['شهادة أو جمعية', 'Certificate or circle'], ['سجّلها وتابع مواعيدها', 'Record one and follow its dates']],
    ['/property', 'building', ['إيراد العقارات', 'Property income'], ['الإيجار والمصاريف والعائد', 'Rent, costs and return']],
    ['/cars', 'car', ['العربية', 'Car'], ['قيمتها، والرخصة والتأمين والصيانة', 'Its value, licence, insurance and service']]]],
  [['سجّل وشارك', 'Record and share'], [
    ['/quick', 'quick', ['إدخال سريع', 'Fast entry'], ['جملة واحدة والبيانات تتملى', 'One sentence fills in the form']],
    ['/telegram', 'plane', ['بوت تليجرام', 'Telegram bot'], ['سجّل واسأل من الشات', 'Record and ask from a chat']],
    ['/import', 'import', ['استيراد من Excel', 'Import from Excel'], ['كل أصولك مرة واحدة', 'All your assets at once']],
    ['/prices', 'markets', ['حدّث أسعارك', 'Update your prices'], ['الأسهم والصناديق والعقار في صفحة واحدة', 'Shares, funds and property on one page']],
    ['/price-alerts', 'bell', ['تنبيهات الأسعار', 'Price alerts'], ['نبلغك لما السعر يوصل', 'Know when a price is reached']],
    ['/report', 'file', ['التقرير الشهري', 'Monthly report'], ['ملف PDF باللي اتغير', 'A PDF of what changed']],
    ['/sharing', 'family', ['عرض العيلة', 'Family view'], ['حد يشوف أصول تختارها', 'Let someone see assets you choose']],
    ['/legacy', 'key', ['ملف الورثة', 'Inheritance file'], ['اللي بتملكه، والورق فين', 'What you own, and where the papers are']]]],
];
export default async function Tools() {
  const { profile: { lang } } = await requirePerson(), t = tr(lang);
  return <><h1>{t(['الأدوات', 'Tools'])}</h1><p className="s mb">{t(['كل أداة بتشتغل على اللي سجلته، من غير ما تكتبه تاني.', 'Every tool works from what you already recorded.'])}</p><MorePages lang={lang} />
    {TOOLS.map(([group, list]) => <section key={group[1]} className="toolgroup"><h2>{t(group)}</h2><div className="toolgrid">{list.map(([href, icon, name, text]) => <Link key={href} className="line" href={href}><span className="tile"><Icon n={icon} /></span><span><b>{t(name)}</b><span className="s">{t(text)}</span></span><Icon n="chevron" size={18} /></Link>)}</div></section>)}</>;
}
