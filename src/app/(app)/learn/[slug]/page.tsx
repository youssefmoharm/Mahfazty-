import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LESSONS } from '@/lib/learn';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { titled } from '@/server/title';

export const generateMetadata = titled(['اتعلّم', 'Learn']);
export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, l = LESSONS.find(x => x.slug === slug), t = tr((await requirePerson()).profile.lang); if (!l) notFound();
  const next = LESSONS[(LESSONS.indexOf(l) + 1) % LESSONS.length]!;
  return <><Link className="back" href="/learn">{t(['كل الشروحات', 'All lessons'])}</Link><article className="lesson"><h1>{t(l.title)}</h1><p className="s mb">{t([`قراية ${l.minutes === 1 ? 'دقيقة' : 'دقيقتين'}`, `${l.minutes} minute read`])}</p>
    {l.parts.map(p => <section key={p.title[1]}><h2>{t(p.title)}</h2>{p.body.map(b => <p key={b[1]}>{t(b)}</p>)}{p.table ? <table><caption className="sr">{t(p.title)}</caption><tbody>{p.table.map(([k, v]) => <tr key={k[1]}><th scope="row">{t(k)}</th><td className="n">{v}</td></tr>)}</tbody></table> : null}</section>)}
    <div className="act"><Link className="btn p" href={l.try.href}>{t(l.try.name)}</Link><Link className="btn" href={`/learn/${next.slug}`}>{t(['اللي بعده: ', 'Next: '])}{t(next.title)}</Link></div>
    <p className="s gap">{t(['شرح عام، مش نصيحة استثمار.', 'General information, not investment advice.'])}{l.sources.length ? <> {t(['المصدر: ', 'Source: '])}{l.sources.map(([n, u]) => <a className="link" key={u} href={u} target="_blank" rel="noreferrer">{t(n)}</a>)}</> : null}</p></article></>;
}
