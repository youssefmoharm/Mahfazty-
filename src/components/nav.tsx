'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { tr, type Lang, type Pair } from '@/lib/i18n';

const solid = (d: string) => <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
const ITEMS: [string, Pair, React.ReactNode][] = [
  ['/overview', ['نظرة عامة', 'Overview'], solid('M11.3 3.3a1 1 0 0 1 1.4 0l8.6 8.2c.5.5.2 1.3-.5 1.3H19V19a2 2 0 0 1-2 2h-3v-5h-4v5H7a2 2 0 0 1-2-2v-6.2H3.2c-.7 0-1-.8-.5-1.3z')],
  ['/assets', ['الأصول', 'Assets'], solid('M11 3.1V13h9.9A9 9 0 1 1 11 3.1zM13.5 2.5a8.5 8.5 0 0 1 8 8h-8z')],
  ['/transactions', ['المعاملات', 'Transactions'], solid('M4 7h11V4l5.5 4.5L15 13v-3H4zM20 17H9v3l-5.5-4.5L9 11v3h11z')],
  ['/settings', ['الإعدادات', 'Settings'], <svg key="s" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" /></svg>],
];
export function Nav({ lang }: { lang: Lang }) {
  const path = usePathname(), t = tr(lang);
  return <>{ITEMS.map(([href, name, icon]) => <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}>{icon}{t(name)}</Link>)}</>;
}
