import Link from 'next/link';
import type { Alert } from '@/lib/alerts';
import type { T } from '@/lib/i18n';

export const AlertList = ({ list, t }: { list: Alert[]; t: T }) => <>{list.map(a => (
  <div className="alert" key={a.key} style={{ '--c': `var(--${a.tone})` } as React.CSSProperties}><div><b>{t(a.title)}</b><p className="s">{t(a.text)}</p></div><Link className="btn t" href={a.href}>{t(a.action)}</Link></div>
))}</>;
