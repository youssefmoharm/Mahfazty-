import Link from 'next/link';
import { LegacyForm } from '@/components/legacy';
import { CATEGORY } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadLegacy } from '@/server/store/legacy';
import { titled } from '@/server/title';

export const generateMetadata = titled(['ملف الورثة', 'Inheritance file']);
export default async function LegacyPage() {
  const { person, totals, portfolio, view: { lang }, f: { t } } = await openBook(), saved = await asPerson(person.id, q => loadLegacy(q, person.id));
  const things = [...totals.holdings.map(h => ({ id: h.asset.id, name: h.asset.name, kind: t(CATEGORY[h.asset.category]) })), ...portfolio.liabilities.filter(l => totals.ledger.debts.get(l.id)?.balance.gt(0)).map(l => ({ id: l.id, name: l.name, kind: t(['عليك', 'You owe']) }))];
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['ملف الورثة', 'Inheritance file'])}</h1><p className="s mb">{t(['ملخص خاص باللي بتملكه واللي عليك والورق فين. بتنزّله بنفسك وتديه لحد بتثق فيه. محفظتى مش بتبعته لحد.', 'A private summary of what you own, what you owe and where the papers are. You download it and give it to someone you trust. Mahfazty never sends it to anyone.'])}</p>
    <LegacyForm lang={lang} things={things} saved={saved} /></>;
}
