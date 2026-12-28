'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { tr, type Lang, type Pair } from '@/lib/i18n';
import { ASK, HOME, SECTIONS, SETTINGS, TOOLS, sectionOf } from '@/lib/places';
import { FindButton } from './find';
import { Icon, type IconName } from './icons';

const MAIN: { key: string; place: { href: string; icon: IconName; name: Pair } }[] = [
  { key: 'home', place: HOME }, ...SECTIONS.filter(s => s.tabs).map(s => ({ key: s.key, place: { href: s.places[0]!.href, icon: s.icon, name: s.name } })), { key: 'ask', place: ASK }, { key: 'more', place: TOOLS },
];
/** Which of the main places a page sits in. */
const placeOf = (path: string) => path.startsWith('/overview') ? 'home' : path.startsWith('/assistant') ? 'ask' : sectionOf(path)?.key ?? (path === '/tools' ? 'more' : null);

const Item = ({ href, icon, name, on }: { href: string; icon: IconName; name: string; on: boolean }) => <Link href={href} aria-current={on ? 'page' : undefined}><Icon n={icon} /><span>{name}</span></Link>;
/** The side menu on a computer: six places and the settings. What is inside each one shows as tabs on its pages.
 *  The comfort mode keeps the four most needed, and the rest are one step away in “All tools”. */
export function SideNav({ lang, comfort }: { lang: Lang; comfort: boolean }) {
  const path = usePathname(), t = tr(lang), at = placeOf(path);
  return <><AddMenu lang={lang} /><FindButton lang={lang} box /><div className="navgroup">{MAIN.filter(m => !comfort || !['follow', 'plan'].includes(m.key)).map(({ key, place }) => <Item key={key} href={place.href} icon={place.icon} name={t(place.name)} on={at === key || (comfort && key === 'more' && (at === 'follow' || at === 'plan'))} />)}</div><div className="navgroup last"><Item {...SETTINGS} name={t(SETTINGS.name)} on={path.startsWith('/settings')} /></div></>;
}
/** The bar on a phone: home, money, the add button, the assistant and everything else. */
export function TabBar({ lang }: { lang: Lang }) {
  const t = tr(lang), at = placeOf(usePathname()), item = (key: string, name?: Pair, on = at === key) => { const { place } = MAIN.find(m => m.key === key)!; return <Item href={place.href} icon={place.icon} name={t(name ?? place.name)} on={on} />; };
  return <>{item('home')}{item('money')}<AddMenu lang={lang} round />{item('ask')}{item('more', ['المزيد', 'More'], at === 'more' || at === 'follow' || at === 'plan')}</>;
}
const FEW = 3;
/** The pages of one section side by side, on each of its main pages. A page further in has its own way back instead.
 *  A narrow screen shows three of them, the open one always among them, and keeps the rest under “More”. */
export function SectionTabs({ lang }: { lang: Lang }) {
  const path = usePathname(), t = tr(lang), s = sectionOf(path), box = useRef<HTMLDialogElement>(null), close = () => box.current!.close();
  if (!s?.tabs || !s.places.some(p => p.href === path)) return null;
  const at = s.places.findIndex(p => p.href === path), few = s.places.filter((_, i) => (at < FEW ? i < FEW : i < FEW - 1 || i === at)), rest = s.places.filter(p => !few.includes(p));
  return <><nav className="sectabs" aria-label={t(s.name)}>{s.places.map(p => <Link key={p.href} className={few.includes(p) ? undefined : 'late'} href={p.href} aria-current={p.href === path ? 'page' : undefined}>{t(p.tab ?? p.name)}</Link>)}
    <button type="button" aria-haspopup="dialog" onClick={() => box.current!.showModal()}>{t(['المزيد', 'More'])}<Icon n="down" size={16} /></button></nav>
    <dialog ref={box} className="ask sheet" aria-label={t(s.name)} onClick={e => { if (e.target === e.currentTarget) close(); }}><div className="sheetbody"><div className="ghead"><h2>{t(s.name)}</h2><button type="button" className="iconbtn" aria-label={t(['اقفل', 'Close'])} onClick={close}><Icon n="close" /></button></div>
      {rest.map(p => <Link key={p.href} className="line" href={p.href} onClick={close}><span className="tile"><Icon n={p.icon} /></span><span><b>{t(p.name)}</b><span className="s">{t(p.text)}</span></span><Icon n="chevron" size={18} /></Link>)}</div></dialog></>;
}
export function TopLinks({ lang, alerts }: { lang: Lang; alerts: number }) {
  const path = usePathname(), t = tr(lang), here = (h: string) => (path.startsWith(h) ? 'page' : undefined);
  return <><Link className="iconbtn" href="/alerts" aria-current={here('/alerts')} aria-label={alerts ? t([`التنبيهات: ${alerts}`, `Alerts: ${alerts}`]) : t(['التنبيهات', 'Alerts'])}><Icon n="bell" />{alerts ? <span className="badge" aria-hidden="true">{alerts}</span> : null}</Link></>;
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
