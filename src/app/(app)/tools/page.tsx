import type { Metadata } from 'next';
import Link from 'next/link';
import { FindButton } from '@/components/find';
import { Icon } from '@/components/icons';
import { tr } from '@/lib/i18n';
import { SECTIONS, SETTINGS } from '@/lib/places';
import { requirePerson } from '@/server/auth';

export const metadata: Metadata = { title: 'الأدوات' };
/** Every page in one place, under the same names as the menu. On a phone each one is an icon with its name, so it all fits in a glance. */
export default async function Tools() {
  const { profile: { lang } } = await requirePerson(), t = tr(lang);
  return <><h1>{t(['كل الأدوات', 'All tools'])}</h1><p className="s mb">{t(['كل أداة بتشتغل على اللي سجلته، من غير ما تكتبه تاني.', 'Every tool works from what you already recorded.'])}</p><FindButton lang={lang} box />
    {SECTIONS.map(s => <section key={s.key} className="toolgroup"><h2>{t(s.name)}</h2><div className="toolgrid">{[...s.places, ...(s.key === 'more' ? [SETTINGS] : [])].map(p => <Link key={p.href} className="line" href={p.href}><span className="tile"><Icon n={p.icon} /></span><span><b>{t(p.name)}</b><span className="s">{t(p.text)}</span></span></Link>)}</div></section>)}</>;
}
