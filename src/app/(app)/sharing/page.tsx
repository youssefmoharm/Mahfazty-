import Link from 'next/link';
import { Accept, CopyLink, StopShare } from '@/components/sharing';
import { cairoDay, dateText } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { loadShares } from '@/server/store/shares';
import { myInvitations } from '@/server/family';
import { titled } from '@/server/title';

export const generateMetadata = titled(['عرض العيلة', 'Family view']);
const SITE = process.env.SITE_URL ?? 'https://mymahfazty.vercel.app';

export default async function Sharing() {
  const { person, portfolio, view, f: { t } } = await openBook(), [mine, theirs] = await Promise.all([asPerson(person.id, q => loadShares(q, person.id)), myInvitations(person)]), names = (ids: string[]) => portfolio.assets.filter(a => ids.includes(a.id)).map(a => a.name).join(t(['، ', ', ']));
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><div className="hero"><div><h1>{t(['عرض العيلة', 'Family view'])}</h1><p className="s">{t(['خلي حد من عيلتك يشوف قيمة أصول تختارها، من غير ما يقدر يغيّر حاجة.', 'Let someone in your family see the value of assets you choose, without being able to change anything.'])}</p></div>{portfolio.assets.length ? <div className="act"><Link className="btn p" href="/sharing/new">{t(['ادعي حد', 'Invite someone'])}</Link></div> : null}</div>
    <div className="cards">
      <section className="card"><h2>{t(['بتشارك مع', 'You share with'])}</h2>{mine.length ? mine.map(s => <div className="alert" key={s.id} style={{ '--c': `var(--${s.accepted ? 'success' : 'warning'})` } as React.CSSProperties}><div><b><bdi>{s.email}</bdi></b><p className="s">{s.accepted ? t(['قبل الدعوة. ', 'Accepted. ']) : t(['لسه ما قبلش الدعوة. ', 'Not accepted yet. '])}{t(['من ', 'Since '])}{dateText(cairoDay(s.date), view.lang)}</p><p className="s">{t(['بيشوف: ', 'Can see: '])}{names(s.assets) || t(['ولا حاجة، لأن الأصول دي اتمسحت', 'nothing, because those assets were cleared'])}</p><div className="act mt-s">{s.accepted ? null : <CopyLink lang={view.lang} text={t([`${person.profile.name || 'حد من عيلتك'} عايز يشاركك جزء من محفظته على محفظتى. اعمل حساب بالإيميل ${s.email} وافتح: ${SITE}/sharing`, `${person.profile.name || 'Someone in your family'} wants to share part of their portfolio with you on Mahfazty. Sign up with ${s.email} and open: ${SITE}/sharing`])} />}<StopShare id={s.id} lang={view.lang} /></div></div></div>) : <p className="s">{t(['مش بتشارك حاجة مع حد.', 'You are not sharing anything.'])}</p>}</section>
      <section className="card"><h2>{t(['بيشاركوا معاك', 'Shared with you'])}</h2>{theirs.length ? theirs.map(s => <div className="alert" key={s.id} style={{ '--c': 'var(--information)' } as React.CSSProperties}><div><b>{s.owner}</b><p className="s">{s.accepted ? t(['بيشاركك جزء من محفظته', 'Shares part of their portfolio with you']) : t(['بيدعوك تشوف جزء من محفظته', 'Invites you to see part of their portfolio'])}</p>{s.accepted ? null : <div className="act mt-s"><Accept id={s.id} lang={view.lang} /></div>}</div>{s.accepted ? <Link className="btn t" href={`/sharing/${s.id}`}>{t(['افتح', 'Open'])}</Link> : null}</div>) : <p className="s">{t(['مفيش حد بيشارك معاك حاجة.', 'Nobody shares anything with you.'])}</p>}</section></div></>;
}
