import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { setLook } from '@/app/actions/account';
import { Type } from '@/components/type';
import { Logo } from '@/components/ui';
import { invited } from '@/server/auth';
import { locale } from '@/server/locale';
import { SITE } from '@/server/site';
import { NAME } from '@/server/title';
import '../brand.css';
import '../app.css';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await locale(), name = t(NAME), title = `${name} | ${t(['كل اللي تملكه في صورة واحدة واضحة', 'Everything you own, in one clear picture'])}`;
  const description = t(['دهب وعقارات وأسهم وصناديق ونقد، ناقص اللي عليك. صافي ثروتك في مكان واحد.', 'Gold, property, shares, funds and cash, minus what you owe. Your net worth in one place.']);
  return {
    metadataBase: new URL(SITE), title: { default: title, template: `%s | ${name}` }, description, icons: { icon: '/brand/app-icon-dark.svg', apple: '/brand/app-icon-180.png' },
    openGraph: { type: 'website', siteName: name, title, description, locale: lang === 'ar' ? 'ar_EG' : 'en_US', images: [{ url: '/brand/share.jpg', width: 1200, height: 630, alt: title }] }, twitter: { card: 'summary_large_image' },
    // Kept out of search engines until sign-up is open to everyone.
    ...(invited('') ? {} : { robots: { index: false } }),
  };
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#FDF8F3' };

const Shapes = () => <svg className="shapes" viewBox="0 0 1536 700" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs><linearGradient id="sand" x1="0" y1="1" x2="1" y2="0"><stop stopColor="var(--sand)" /><stop offset="1" stopColor="var(--sand)" stopOpacity=".25" /></linearGradient><linearGradient id="sage" x1=".7" y1="0" x2=".2" y2="1"><stop stopColor="var(--sage)" /><stop offset="1" stopColor="var(--sage)" stopOpacity="0" /></linearGradient></defs><path d="M225 0H475L0 462V230Z" fill="url(#sand)" /><path d="M0 275C60 235 150 245 192 275L0 462Z" fill="url(#sand)" /><path d="M1536 0H1378C1330 25 1303 70 1303 130V330L1536 105Z" fill="url(#sage)" /><path d="M1536 170C1500 172 1470 190 1445 215L1270 400L1310 445L1536 360Z" fill="url(#sand)" /></svg>;

/** The pages before the app: always light, as on the brand board. */
export default async function OutsideLayout({ children }: { children: React.ReactNode }) {
  const { lang, t } = await locale();
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme="light">
      <body className="out"><div className="app"><main className="main"><Shapes />
        <div className="top"><Link className="logo" href="/" style={{ display: 'flex', minHeight: 44, alignItems: 'center' }}><Logo lang={lang} /></Link><form className="tools" action={setLook} style={{ maxWidth: 'none' }}><button className="btn t" name="lang" value={lang === 'ar' ? 'en' : 'ar'} lang={lang === 'ar' ? 'en' : 'ar'}>{lang === 'ar' ? 'English' : 'العربية'}</button><Link className="btn t" href="/sign-in">{t(['دخول', 'Sign in'])}</Link></form></div>
        {children}
        <footer className="in foot s"><Link href="/privacy">{t(['الخصوصية', 'Privacy'])}</Link></footer></main></div><Type lang={lang} /></body>
    </html>
  );
}
