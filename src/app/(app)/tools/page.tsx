import type { Metadata } from 'next';
import Link from 'next/link';
import type { Pair } from '@/lib/i18n';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';

export const metadata: Metadata = { title: 'الأدوات' };
const TOOLS: [string, Pair, Pair][] = [
  ['/analytics', ['التحليلات', 'Analytics'], ['أداء كل أصل، وفلوسك قصاد مكسب السوق.', 'How each asset did, and your money against the market.']],
  ['/zakat', ['حاسبة الزكاة', 'Zakat calculator'], ['اللي عليك من دهبك ونقدك واستثماراتك.', 'What is due from your gold, cash and investments.']],
  ['/goals', ['الأهداف', 'Goals'], ['حدد هدف زي عربية أو شقة، وشوف وصلت لفين.', 'Set a target such as a car or a home, and see how far along you are.']],
  ['/report', ['التقرير الشهري', 'Monthly report'], ['ملف PDF بصافي ثروتك واللي اتغير في الشهر.', 'A PDF of your net worth and what changed.']],
  ['/price-alerts', ['تنبيهات الأسعار', 'Price alerts'], ['نبلغك لما الدهب أو الدولار يوصل لسعر تختاره.', 'Know when gold or the dollar reaches your price.']],
  ['/assets/new/savings', ['شهادة بنك', 'Bank certificate'], ['العائد ومواعيده وتاريخ ما تخلص.', 'Its interest, payment days and maturity.']],
  ['/assets/new/savings?kind=circle', ['جمعية', 'Savings circle'], ['الأقساط ودورك في القبض.', 'Payments and your turn.']],
];
export default async function Tools() {
  const t = tr((await requirePerson()).profile.lang);
  return <><h1 className="mb">{t(['الأدوات', 'Tools'])}</h1><div className="cards">{TOOLS.map(([href, name, text]) => <Link key={href} className="card tool" href={href}><h2>{t(name)}</h2><p className="s">{t(text)}</p></Link>)}</div></>;
}
