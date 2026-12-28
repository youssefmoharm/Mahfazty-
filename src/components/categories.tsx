import Link from 'next/link';
import { CATEGORY, type T } from '@/lib/i18n';
import type { Category } from '@/lib/types';
import { Dot } from './ui';
const ORDER: Category[] = ['gold', 'cash', 'savings', 'real_estate', 'stocks', 'funds', 'silver', 'lent', 'other'];
export const Categories = ({ t }: { t: T }) => <>
  <div className="cats">{ORDER.map(k => <Link key={k} className="cat" href={`/assets/new/${k}`}><Dot c={k} />{t(CATEGORY[k])}</Link>)}</div>
  <p className="gap">{t(['عليك فلوس لحد؟', 'Do you owe money?'])} <Link className="back" href="/transactions/new?type=borrow">{t(['أضف التزام', 'Add a liability'])}</Link></p>
</>;
