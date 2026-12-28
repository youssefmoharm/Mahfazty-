'use client';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { tr, type Lang } from '@/lib/i18n';
import { KEPT, most, readCounts } from '@/lib/often';
import { Icon } from './icons';

const read = () => { try { return localStorage.getItem(KEPT); } catch { return null; } };
export function Often({ lang }: { lang: Lang }) {
  const t = tr(lang), kept = useSyncExternalStore(() => () => {}, read, () => null), counts = readCounts(kept), own = Object.values(counts).some(n => n > 1);
  return <section className="toolgroup"><h2>{t(own ? ['أكتر حاجة بتستخدمها', 'What you use most'] : ['ابدأ من هنا', 'Start here'])}</h2><div className="toolgrid">{most(counts).map(p => <Link key={p.href} className="line" href={p.href}><span className="tile"><Icon n={p.icon} /></span><span><b>{t(p.name)}</b><span className="s">{t(p.text)}</span></span></Link>)}</div></section>;
}
