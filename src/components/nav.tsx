'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { tr, type Lang, type Pair } from '@/lib/i18n';
import { Icon, type IconName } from './icons';

const ITEMS: Record<string, [Pair, IconName]> = {
  '/overview': [['نظرة عامة', 'Overview'], 'home'], '/assets': [['الأصول', 'Assets'], 'assets'], '/transactions': [['المعاملات', 'Transactions'], 'moves'], '/markets': [['الأسواق', 'Markets'], 'markets'],
  '/analytics': [['التحليلات', 'Analytics'], 'analytics'], '/assistant': [['المساعد', 'Assistant'], 'chat'], '/tools': [['الأدوات', 'Tools'], 'tools'], '/settings': [['الإعدادات', 'Settings'], 'settings'],
};
const MENU: [Pair | null, string[]][] = [[['محفظتك', 'Your portfolio'], ['/overview', '/assets', '/transactions']], [['تابع وافهم', 'Follow and understand'], ['/markets', '/analytics']], [['يساعدك', 'Helpers'], ['/assistant', '/tools']], [null, ['/settings']]];
const MORE = ['/transactions', '/markets', '/analytics', '/settings'];
/** Pages reached from the tools page. */
const INSIDE = ['/zakat', '/goals', '/inflation', '/report', '/sharing', '/price-alerts', '/calendar', '/debts', '/property', '/what-if', '/import', '/quick', '/legacy', '/week', '/checkup', '/purchase', '/plans', '/owed', '/cars', '/challenges', '/learn', '/year', '/telegram'];
const opens = (path: string, href: string, phone?: boolean) => [href, ...(href === '/markets' ? ['/prices'] : []), ...(href === '/tools' ? [...INSIDE, ...(phone ? MORE : [])] : [])].some(h => path === h || path.startsWith(`${h}/`));

function Item({ href, lang, path, phone }: { href: string; lang: Lang; path: string; phone?: boolean }) {
  const [name, icon] = ITEMS[href]!, t = tr(lang);
  return <Link href={href} aria-current={opens(path, href, phone) ? 'page' : undefined}><Icon n={icon} /><span>{phone && href === '/tools' ? t(['المزيد', 'More']) : t(name)}</span></Link>;
}
/** The side menu on a computer: everything, in groups. */
export function SideNav({ lang }: { lang: Lang }) {
  const path = usePathname(), t = tr(lang);
  return <><AddMenu lang={lang} />{MENU.map(([group, list]) => <div className={group ? 'navgroup' : 'navgroup last'} key={list[0]}>{group ? <p>{t(group)}</p> : null}{list.map(href => <Item key={href} {...{ href, lang, path }} />)}</div>)}</>;
}
/** The bar on a phone: two pages, the add button, and two more. Everything else opens from the last one. */
export function TabBar({ lang }: { lang: Lang }) {
  const path = usePathname(), item = (href: string) => <Item {...{ href, lang, path }} phone />;
  return <>{item('/overview')}{item('/assets')}<AddMenu lang={lang} round />{item('/assistant')}{item('/tools')}</>;
}
/** The pages the phone's bar has no room for, at the top of the tools page. */
export function MorePages({ lang }: { lang: Lang }) {
  const path = usePathname();
  return <nav className="morepages" aria-label={tr(lang)(['باقي الصفحات', 'More pages'])}>{MORE.map(href => <Item key={href} {...{ href, lang, path }} />)}</nav>;
}
export function TopLinks({ lang, alerts }: { lang: Lang; alerts: number }) {
  const path = usePathname(), t = tr(lang), here = (h: string) => (path.startsWith(h) ? 'page' : undefined);
  return <><Link className="iconbtn" href="/alerts" aria-current={here('/alerts')} aria-label={alerts ? t([`التنبيهات: ${alerts}`, `Alerts: ${alerts}`]) : t(['التنبيهات', 'Alerts'])}><Icon n="bell" />{alerts ? <span className="badge" aria-hidden="true">{alerts}</span> : null}</Link>
    <Link className="iconbtn phone" href="/settings" aria-current={here('/settings')} aria-label={t(['الإعدادات', 'Settings'])}><Icon n="settings" /></Link></>;
}

const ADD: [string, IconName, Pair, Pair][] = [
  ['/quick', 'quick', ['إدخال سريع', 'Fast entry'], ['اكتب أو قول اللي حصل في جملة', 'Type or say it in one sentence']],
  ['/assets/new', 'assets', ['أصل جديد', 'New asset'], ['دهب، نقد، شهادة، عقار، أسهم…', 'Gold, cash, certificate, property, shares…']],
  ['/transactions/new', 'moves', ['معاملة', 'Transaction'], ['شرا، بيع، إيداع، سحب أو تحويل', 'Buy, sell, deposit, withdraw or transfer']],
  ['/transactions/new?type=borrow', 'debt', ['التزام عليك', 'Liability'], ['قرض أو قسط أو دين', 'A loan, installments or a debt']],
  ['/owed#new', 'hand', ['فلوس ليك عند حد', 'Money owed to you'], ['سلّفت حد، وهيرجّعها إمتى', 'You lent someone, and when it is due']],
  ['/import', 'import', ['من ملف Excel', 'From an Excel file'], ['كل أصولك مرة واحدة', 'All your assets at once']],
];
/** The one place to record anything, open from every page. */
function AddMenu({ lang, round }: { lang: Lang; round?: boolean }) {
  const t = tr(lang), box = useRef<HTMLDialogElement>(null), close = () => box.current!.close(), name = t(['إضافة', 'Add']);
  return <><button type="button" className={round ? 'addround' : 'btn p addbtn'} aria-haspopup="dialog" aria-label={round ? name : undefined} onClick={() => box.current!.showModal()}><Icon n="plus" size={round ? 26 : 20} />{round ? null : name}</button>
    <dialog ref={box} className="ask sheet" aria-label={t(['عايز تسجّل إيه؟', 'What do you want to record?'])} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="sheetbody"><div className="ghead"><h2>{t(['عايز تسجّل إيه؟', 'What do you want to record?'])}</h2><button type="button" className="iconbtn" aria-label={t(['اقفل', 'Close'])} onClick={close}><Icon n="close" /></button></div>
        {ADD.map(([href, icon, title, text]) => <Link key={href} className="line" href={href} onClick={close}><span className="tile"><Icon n={icon} /></span><span><b>{t(title)}</b><span className="s">{t(text)}</span></span><Icon n="chevron" size={18} /></Link>)}</div>
    </dialog></>;
}
