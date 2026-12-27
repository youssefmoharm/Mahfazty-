'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { tr, type Lang, type Pair } from '@/lib/i18n';

const solid = (d: string) => <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
const ITEMS: [string, Pair, React.ReactNode][] = [
  ['/overview', ['نظرة عامة', 'Overview'], solid('M11.3 3.3a1 1 0 0 1 1.4 0l8.6 8.2c.5.5.2 1.3-.5 1.3H19V19a2 2 0 0 1-2 2h-3v-5h-4v5H7a2 2 0 0 1-2-2v-6.2H3.2c-.7 0-1-.8-.5-1.3z')],
  ['/assets', ['الأصول', 'Assets'], solid('M11 3.1V13h9.9A9 9 0 1 1 11 3.1zM13.5 2.5a8.5 8.5 0 0 1 8 8h-8z')],
  ['/transactions', ['المعاملات', 'Transactions'], solid('M4 7h11V4l5.5 4.5L15 13v-3H4zM20 17H9v3l-5.5-4.5L9 11v3h11z')],
  ['/markets', ['الأسواق', 'Markets'], solid('M3.300 16.300 9 10.600l4 4L18.600 9H15V6.500h8v8h-2.500v-3.700L13 18.200l-4-4-3.900 3.900z')],
  ['/analytics', ['التحليلات', 'Analytics'], solid('M4 13h4v7H4zM10 8.500h4V20h-4zM16 4h4v16h-4z')],
  ['/tools', ['الأدوات', 'Tools'], solid('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.500 12.500l4 4-4 4-4-4z')],
  ['/settings', ['الإعدادات', 'Settings'], <svg key="s" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" /></svg>],
];
const TABS = ['/overview', '/assets', '/transactions', '/markets', '/tools'];
/** Pages reached from the tools page. */
const INSIDE: Record<string, string[]> = { '/tools': ['/zakat', '/goals', '/inflation', '/report', '/assistant', '/sharing', '/price-alerts', '/calendar', '/debts', '/property', '/what-if', '/import', '/quick', '/legacy'] };
/** The side menu shows everything. The bar on a phone has room for five: analytics open from the tools page, and settings sit at the top. */
export function Nav({ lang, tabs }: { lang: Lang; tabs?: boolean }) {
  const path = usePathname(), t = tr(lang);
  return <>{(tabs ? ITEMS.filter(i => TABS.includes(i[0])) : ITEMS).map(([href, name, icon]) => <Link key={href} href={href} aria-current={[href, ...(INSIDE[href] ?? []), ...(tabs && href === '/tools' ? ['/analytics'] : [])].some(h => path.startsWith(h)) ? 'page' : undefined}>{icon}{t(name)}</Link>)}</>;
}
export function TopLinks({ lang, alerts }: { lang: Lang; alerts: number }) {
  const path = usePathname(), t = tr(lang), [settings, , icon] = ITEMS.find(i => i[0] === '/settings')!, here = (h: string) => (path.startsWith(h) ? 'page' : undefined);
  return <><Link className="btn t round" href="/alerts" aria-current={here('/alerts')} aria-label={alerts ? t([`التنبيهات: ${alerts}`, `Alerts: ${alerts}`]) : t(['التنبيهات', 'Alerts'])}>{solid('M12 2.500a6.500 6.500 0 0 0-6.500 6.500v4.200L3.700 16.700c-.4.700.1 1.300.8 1.300h15c.7 0 1.200-.7.800-1.300l-1.800-3.500V9A6.500 6.500 0 0 0 12 2.500zM9.500 19.500a2.500 2.500 0 0 0 5 0z')}{alerts ? <span className="badge" aria-hidden="true">{alerts}</span> : null}</Link>
    <span className="extra"><Link className="btn t" href={settings} aria-current={here(settings)} aria-label={t(['الإعدادات', 'Settings'])}>{icon}</Link></span></>;
}
