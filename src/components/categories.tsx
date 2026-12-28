import Link from 'next/link';
import { CATEGORY, type T } from '@/lib/i18n';
import type { Category } from '@/lib/types';
import { Icon, type IconName } from './icons';
const ICON: Record<Category, IconName> = { gold: 'gold', cash: 'note', savings: 'bank', real_estate: 'building', stocks: 'markets', funds: 'assets', silver: 'gold', lent: 'hand', other: 'star' };
const ORDER: Category[] = ['gold', 'cash', 'savings', 'real_estate', 'stocks', 'funds', 'silver', 'lent', 'other'];
export const Categories = ({ t }: { t: T }) => <>
  <div className="cats">{ORDER.map(k => <Link key={k} className="cat" href={`/assets/new/${k}`}><span className="tile"><Icon n={ICON[k]} /></span>{t(CATEGORY[k])}</Link>)}</div>
  <p className="gap">{t(['عليك فلوس لحد؟', 'Do you owe money?'])} <Link className="back" href="/transactions/new?type=borrow">{t(['أضف التزام', 'Add a liability'])}</Link></p>
</>;
