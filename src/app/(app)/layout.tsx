import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { after } from 'next/server';
import { Suspense } from 'react';
import { Counter } from '@/components/counter';
import { Live } from '@/components/live';
import { Icon } from '@/components/icons';
import { Feedback } from '@/components/feedback';
import { Find, FindButton } from '@/components/find';
import { Undo } from '@/components/undo';
import { SectionTabs, SideNav, TabBar, TopLinks } from '@/components/nav';
import { Moving } from '@/components/moving';
import { Type } from '@/components/type';
import { Logo } from '@/components/ui';
import { setLook } from '@/app/actions/account';
import { CATEGORY, tr, type Lang } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { locale } from '@/server/locale';
import { openAlerts } from '@/server/alerts';
import { openBook } from '@/server/book';
import { refreshIfOld } from '@/server/prices';
import { NAME } from '@/server/title';
import '../brand.css';
import '../app.css';

export async function generateMetadata(): Promise<Metadata> { const { t } = await locale(), name = t(NAME); return { title: { default: name, template: `%s | ${name}` }, icons: { icon: '/brand/app-icon-dark.svg', apple: '/brand/app-icon-180.png' }, robots: { index: false } }; }
// Every page here belongs to one signed-in person, so nothing is built ahead of time.
export const dynamic = 'force-dynamic';
export const generateViewport = async (): Promise<Viewport> => { const { profile: { theme } } = await requirePerson(), light = '#FDF8F3', dark = '#081313'; return { width: 'device-width', initialScale: 1, themeColor: theme === 'light' ? light : theme === 'system' ? [{ media: '(prefers-color-scheme: light)', color: light }, { media: '(prefers-color-scheme: dark)', color: dark }] : dark }; };

/** Counted after the page has started to show. A failure here belongs to the page, which explains it; the menu still works. */
const Bell = async ({ lang }: { lang: Lang }) => <TopLinks lang={lang} alerts={await openAlerts().then(a => a.length, () => 0)} />;
/** The search knows someone's assets by name. If they cannot be read, it still finds every page. */
const Search = async ({ lang }: { lang: Lang }) => <Find lang={lang} assets={await openBook().then(b => b.portfolio.assets.map(a => ({ id: a.id, name: a.name, kind: tr(lang)(CATEGORY[a.category]) })), () => [])} />;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile: { lang, theme } } = await requirePerson(), { comfort } = await locale(), t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  after(refreshIfOld);
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme={theme === 'system' ? undefined : theme} data-comfort={comfort || undefined}>
      <body>
        <a className="skip" href="#main">{t('روح للمحتوى', 'Skip to content')}</a>
        <div className="app">
          <nav className="side" aria-label={t('القائمة', 'Main')}><Logo lang={lang} mark /><SideNav lang={lang} comfort={comfort} /></nav>
          <main className="main" id="main">
            <div className="top"><Link className="logo" href="/overview"><Logo lang={lang} /></Link>
              <div className="tools"><FindButton lang={lang} /></div><form className="tools" action={setLook} style={{ maxWidth: 'none' }}>
                <Suspense fallback={<TopLinks lang={lang} alerts={0} />}><Bell lang={lang} /></Suspense>
                <button className="iconbtn text wideonly" name="lang" value={lang === 'ar' ? 'en' : 'ar'} lang={lang === 'ar' ? 'en' : 'ar'}>{lang === 'ar' ? 'English' : 'العربية'}</button>
                {theme === 'system' ? null : <button className="iconbtn wideonly" name="theme" value={theme === 'dark' ? 'light' : 'dark'} aria-label={theme === 'dark' ? t('المظهر الفاتح', 'Light theme') : t('المظهر الداكن', 'Dark theme')}><Icon n={theme === 'dark' ? 'sun' : 'moon'} /></button>}
              </form><Feedback lang={lang} />
            </div>
            <SectionTabs lang={lang} />
            {children}
          </main>
        </div>
        <nav className="tabs" aria-label={t('الأقسام', 'Sections')}><TabBar lang={lang} /></nav>
        <Suspense fallback={<Find lang={lang} assets={[]} />}><Search lang={lang} /></Suspense>
        <Undo lang={lang} /><Live /><Counter /><Suspense><Moving /></Suspense><Type lang={lang} />
      </body>
    </html>
  );
}
