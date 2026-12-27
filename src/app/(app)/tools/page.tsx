import type { Metadata } from 'next';
import Link from 'next/link';
import type { Pair } from '@/lib/i18n';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';

export const metadata: Metadata = { title: 'الأدوات' };
const TOOLS: [Pair, [string, Pair, Pair][]][] = [
  [['كل يوم', 'Day to day'], [
    ['/quick', ['إدخال سريع', 'Fast entry'], ['اكتب أو قول اللي حصل، والبيانات تتملى لوحدها.', 'Type or say what happened, and the form fills itself in.']],
    ['/assistant', ['المساعد', 'Assistant'], ['اتكلم معاه عن محفظتك بالعربي أو الإنجليزي.', 'Talk about your portfolio in Arabic or English.']],
    ['/calendar', ['تقويم الفلوس', 'Money calendar'], ['كل اللي جاي لك وعليك، بمواعيده.', 'Everything coming in and going out, by date.']],
    ['/price-alerts', ['تنبيهات الأسعار', 'Price alerts'], ['نبلغك لما الدهب أو الدولار يوصل لسعر تختاره.', 'Know when gold or the dollar reaches your price.']]]],
  [['مواعيد ودخل', 'Dates and income'], [
    ['/debts', ['الأقساط والديون', 'Installments and debts'], ['بتدفع كام في الشهر، وهتخلص إمتى.', 'What you pay a month, and when it ends.']],
    ['/property', ['إيراد العقارات', 'Property income'], ['الإيجار والمصاريف والعائد السنوي الفعلي.', 'Rent, costs and the real yearly return.']],
    ['/assets/new/savings', ['شهادة بنك', 'Bank certificate'], ['العائد ومواعيده وتاريخ ما تخلص.', 'Its interest, payment days and maturity.']],
    ['/assets/new/savings?kind=circle', ['جمعية', 'Savings circle'], ['الأقساط ودورك في القبض.', 'Payments and your turn.']]]],
  [['افهم وخطّط', 'Understand and plan'], [
    ['/analytics', ['التحليلات', 'Analytics'], ['أداء كل أصل، وفلوسك قصاد مكسب السوق.', 'How each asset did, and your money against the market.']],
    ['/what-if', ['ماذا لو؟', 'What if?'], ['شوف ثروتك لو الدهب أو الدولار اتحرك.', 'See your net worth if gold or the dollar moves.']],
    ['/goals', ['الأهداف', 'Goals'], ['حدد هدف زي عربية أو شقة، وشوف وصلت لفين.', 'Set a target such as a car or a home, and see how far along you are.']],
    ['/inflation', ['العائد الحقيقي', 'Real return'], ['مكسبك بعد التضخم، وقصاد الدهب والدولار.', 'Your gain after inflation, and against gold and dollars.']],
    ['/zakat', ['حاسبة الزكاة', 'Zakat calculator'], ['اللي عليك من دهبك ونقدك واستثماراتك.', 'What is due from your gold, cash and investments.']]]],
  [['ملفات وعيلة', 'Files and family'], [
    ['/import', ['استيراد من Excel', 'Import from Excel'], ['هات أصولك كلها مرة واحدة من ملف Excel أو CSV.', 'Bring in all your assets at once from an Excel or CSV file.']],
    ['/report', ['التقرير الشهري', 'Monthly report'], ['ملف PDF بصافي ثروتك واللي اتغير في الشهر.', 'A PDF of your net worth and what changed.']],
    ['/sharing', ['عرض العيلة', 'Family view'], ['حد من عيلتك يشوف أصول تختارها، من غير ما يغيّر حاجة.', 'Someone in your family sees assets you choose, and can’t change them.']],
    ['/legacy', ['ملف الورثة', 'Inheritance file'], ['ملخص خاص باللي بتملكه والورق فين، لحد بتثق فيه.', 'A private summary of what you own and where the papers are, for someone you trust.']]]],
];
export default async function Tools() {
  const t = tr((await requirePerson()).profile.lang);
  return <><h1 className="mb">{t(['الأدوات', 'Tools'])}</h1>{TOOLS.map(([group, list]) => <section key={group[1]} className="mb"><h2 className="group">{t(group)}</h2><div className="cards">{list.map(([href, name, text]) => <Link key={href} className="card tool" href={href}><h3>{t(name)}</h3><p className="s">{t(text)}</p></Link>)}</div></section>)}</>;
}
