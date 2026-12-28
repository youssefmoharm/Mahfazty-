import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { after } from 'next/server';
import { Suspense } from 'react';
import { Counter } from '@/components/counter';
import { Live } from '@/components/live';
import { Icon } from '@/components/icons';
import { Feedback } from '@/components/feedback';
import { SideNav, TabBar, TopLinks } from '@/components/nav';
import { Moving } from '@/components/moving';
import { Type } from '@/components/type';
import { Logo } from '@/components/ui';
import { setLook } from '@/app/actions/account';
import type { Lang } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { openAlerts } from '@/server/alerts';
import { refreshIfOld } from '@/server/prices';
import '../brand.css';
import '../app.css';

export const metadata: Metadata = { title: { default: 'محفظتى', template: '%s | محفظتى' }, icons: { icon: '/brand/app-icon-dark.svg' }, robots: { index: false } };
// Every page here belongs to one signed-in person, so nothing is built ahead of time.
export const dynamic = 'force-dynamic';
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

/** Counted after the page has started to show. A failure here belongs to the page, which explains it; the menu still works. */
const Bell = async ({ lang }: { lang: Lang }) => <TopLinks lang={lang} alerts={await openAlerts().then(a => a.length, () => 0)} />;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile: { lang, theme } } = await requirePerson(), t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  after(refreshIfOld);
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme={theme === 'system' ? undefined : theme}>
      <body>
        <a className="skip" href="#main">{t('روح للمحتوى', 'Skip to content')}</a>
        <div className="app">
          <nav className="side" aria-label={t('القائمة', 'Main')}><Logo lang={lang} mark /><SideNav lang={lang} /></nav>
          <main className="main" id="main">
            <div className="top"><Link className="logo" href="/overview"><Logo lang={lang} /></Link>
              <form className="tools" action={setLook} style={{ maxWidth: 'none' }}>
                <Suspense fallback={<TopLinks lang={lang} alerts={0} />}><Bell lang={lang} /></Suspense>
                <button className="iconbtn text wideonly" name="lang" value={lang === 'ar' ? 'en' : 'ar'} lang={lang === 'ar' ? 'en' : 'ar'}>{lang === 'ar' ? 'English' : 'العربية'}</button>
                {theme === 'system' ? null : <button className="iconbtn wideonly" name="theme" value={theme === 'dark' ? 'light' : 'dark'} aria-label={theme === 'dark' ? t('المظهر الفاتح', 'Light theme') : t('المظهر الداكن', 'Dark theme')}><Icon n={theme === 'dark' ? 'sun' : 'moon'} /></button>}
              </form><Feedback lang={lang} />
            </div>
            {children}
          </main>
        </div>
        <nav className="tabs" aria-label={t('الأقسام', 'Sections')}><TabBar lang={lang} /></nav>
        <Live /><Counter /><Suspense><Moving /></Suspense><Type lang={lang} />
      </body>
    </html>
  );
}
