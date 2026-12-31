import Link from 'next/link';
import { FindButton } from '@/components/find';
import { Often } from '@/components/often';
import { Icon } from '@/components/icons';
import { tr } from '@/lib/i18n';
import { SECTIONS, SETTINGS } from '@/lib/places';
import { requirePerson } from '@/server/auth';
import { titled } from '@/server/title';

export const generateMetadata = titled(['الأدوات', 'All tools']);
/** The tools this device opens most, then every page folded under the same names as the menu, so the page stays one screen long. */
export default async function Tools() {
  const { profile: { lang } } = await requirePerson(), t = tr(lang);
  return <><h1>{t(['كل الأدوات', 'All tools'])}</h1><p className="s mb">{t(['كل أداة بتشتغل على اللي سجلته، من غير ما تكتبه تاني.', 'Every tool works from what you already recorded.'])}</p><FindButton lang={lang} box /><Often lang={lang} />
    <section className="card folds"><h2>{t(['كل الصفحات', 'Every page'])}</h2>{SECTIONS.map(s => { const list = [...s.places, ...(s.key === 'more' ? [SETTINGS] : [])]; return <details key={s.key} name="tools"><summary><span className="tile"><Icon n={s.icon} /></span><span><b>{t(s.name)}</b><span className="s">{list.slice(0, 3).map(p => t(p.name)).join(t(['، ', ', ']))}{list.length > 3 ? '…' : ''}</span></span><Icon n="down" size={18} /></summary>
      <div className="toollist">{list.map(p => <Link key={p.href} className="line" href={p.href}><span className="tile"><Icon n={p.icon} size={20} /></span><span><b>{t(p.name)}</b><span className="s">{t(p.text)}</span></span></Link>)}</div></details>; })}</section></>;
}
