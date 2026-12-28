import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { LESSONS } from '@/lib/learn';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';

export const metadata: Metadata = { title: 'اتعلّم' };
export default async function Learn() {
  const t = tr((await requirePerson()).profile.lang);
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['اتعلّم', 'Learn'])}</h1><p className="s mb">{t(['شرح قصير بالعامية، من غير كلام بنوك.', 'Short, plain explanations, without bank language.'])}</p>
    <div className="toolgrid lessons">{LESSONS.map(l => <Link key={l.slug} className="line" href={`/learn/${l.slug}`}><span className="tile"><Icon n={l.icon} /></span><span><b>{t(l.title)}</b><span className="s">{t(l.text)}</span></span><Icon n="chevron" size={18} /></Link>)}</div></>;
}
