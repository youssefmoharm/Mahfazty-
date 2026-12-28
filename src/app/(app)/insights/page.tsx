import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Num } from '@/components/ui';
import { dateText, shiftDay, today, tr } from '@/lib/i18n';
import { usageOf, weekOf, type Use } from '@/lib/usage';
import { requireOwner } from '@/server/feedback';
import { asJob } from '@/server/db';

export const metadata: Metadata = { title: 'استخدام التطبيق' };
/** For the people who run Mahfazty. Everyone else is told the page does not exist. */
export default async function Insights({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const me = await requireOwner(); if (!me) notFound();
  const { lang } = me.profile, t = tr(lang), now = weekOf(today()), last = (await searchParams).week === 'last', week = last ? shiftDay(now, -7) : now;
  const uses = await asJob(async q => (await q("select on_date, feature, opens, devices from app.usage where on_date >= $1::date - 7", [shiftDay(now, -7)])).rows.map((r): Use => ({ date: r.on_date, feature: r.feature, opens: r.opens, devices: r.devices }))), rows = usageOf(uses, week), used = rows.filter(r => r.opens), idle = rows.filter(r => !r.opens), top = Math.max(1, ...used.map(r => r.devices));
  return <><Link className="back" href="/settings">{t(['الإعدادات', 'Settings'])}</Link><div className="hero"><div><h1>{t(['استخدام التطبيق', 'App usage'])}</h1><p className="s">{t(['أنهي صفحات الناس بتفتحها. أعداد بس، من غير أسماء ولا مبالغ.', 'Which pages people open. Counts only, without names or amounts.'])}</p></div>
      <nav className="pills" aria-label={t(['الأسبوع', 'Week'])}><Link className="pill" href="/insights" aria-current={!last}>{t(['الأسبوع ده', 'This week'])}</Link><Link className="pill" href="/insights?week=last" aria-current={last}>{t(['الأسبوع اللي فات', 'Last week'])}</Link></nav></div>
    <section className="card mb"><div className="ghead mb"><h2>{t(['المستخدم', 'Used'])}</h2><span className="s">{dateText(week, lang)} – {dateText(shiftDay(week, 6), lang)}</span></div>
      {used.length ? <div className="use">{used.map(r => <div key={r.feature}><b>{t(r.name)}</b><span className="usebar" aria-hidden="true"><i style={{ width: `${(r.devices / top) * 100}%` }} /></span><span><b><Num>{r.devices}</Num></b> <span className="s">{t([r.devices >= 3 && r.devices <= 10 ? 'أجهزة' : 'جهاز', r.devices === 1 ? 'device' : 'devices'])}{r.devices !== r.before ? <> (<Num>{r.devices > r.before ? '+' : '−'}{Math.abs(r.devices - r.before)}</Num>)</> : null}</span></span><span className="s"><Num>{r.opens}</Num> {t(['فتحة', r.opens === 1 ? 'open' : 'opens'])}</span></div>)}</div> : <p className="s">{t(['لسه مفيش أرقام للأسبوع ده.', 'There are no counts for this week yet.'])}</p>}
      <p className="s gap">{t(['الرقم بين القوسين هو الفرق عن الأسبوع اللي قبله. الجهاز بيتعد مرة واحدة في الأسبوع لكل صفحة، واللي بيفتح من موبايل وكمبيوتر بيتعد مرتين.', 'The figure in brackets is the change from the week before. A device counts once a week for each page, and someone who uses a phone and a computer counts twice.'])}</p></section>
    {idle.length ? <section className="card"><h2>{t(['محدش فتحها الأسبوع ده', 'Not opened this week'])}</h2><p className="s">{idle.map(r => t(r.name)).join(t(['، ', ', ']))}</p></section> : null}</>;
}
