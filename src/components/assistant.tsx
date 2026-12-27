'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { agreeAssistant, askFreely, askReady, type Reply } from '@/app/actions/assistant';
import { CONSENT, READY } from '@/lib/assistant';
import { tr, type Lang } from '@/lib/i18n';
import { Problem, useAction } from './buttons';

type Turn = { id: number; question: string; reply: Reply | null };
export function Assistant({ lang, ready, agreed, left, limit }: { lang: Lang; ready: boolean; agreed: boolean; left: number; limit: number }) {
  const t = tr(lang), [turns, setTurns] = useState<Turn[]>([]), [text, setText] = useState(''), [used, setUsed] = useState(0), [pending, go] = useTransition(), end = useRef<HTMLDivElement>(null), rest = Math.max(0, left - used);
  useEffect(() => { if (turns.length) end.current?.scrollIntoView({ block: 'nearest' }); }, [turns]);
  const ask = (question: string, work: () => Promise<Reply>) => {
    const id = Date.now(); setTurns(x => [...x, { id, question, reply: null }]);
    go(async () => {
      let reply: Reply; try { reply = await work(); } catch { reply = { ok: false, counted: false, error: t(['ماوصلناش للموقع. حدّث الصفحة وجرّب تاني.', 'We could not reach the app. Reload the page and try again.']) }; }
      if (reply.counted) setUsed(n => n + 1); setTurns(x => x.map(y => (y.id === id ? { ...y, reply } : y)));
    });
  };
  return <>
    <div className="talk" aria-live="polite">{turns.map(x => <div key={x.id} className="turn"><p className="q">{x.question}</p>{!x.reply ? <p className="s">{t(['بحسبها…', 'Working it out…'])}</p> : !x.reply.ok ? <p className="err">{x.reply.error}</p> : <>{x.reply.say ? <p className="card">{x.reply.say}</p> : null}{x.reply.answers.map((a, i) => <section className="card" key={i}><h2>{a.title}</h2>{a.big ? <p className={`total n${a.tone ? ` ${a.tone}` : ''}`}><bdi>{a.big}</bdi></p> : null}
      {a.rows.length ? <dl>{a.rows.map(([k, v], j) => <div key={j} style={{ display: 'contents' }}><dt>{k}</dt><dd className="n"><bdi>{v}</bdi></dd></div>)}</dl> : null}{a.note ? <p className="s" style={{ marginTop: 8 }}>{a.note}</p> : null}<Link className="back" href={a.href}>{t(['شوف التفاصيل', 'See the details'])}</Link></section>)}</>}</div>)}<div ref={end} /></div>
    {ready && agreed ? <form className="askbar" onSubmit={e => { e.preventDefault(); const question = text.trim(); if (question) { setText(''); ask(question, () => askFreely(question)); } }}><input value={text} maxLength={300} disabled={!rest} aria-label={t(['سؤالك', 'Your question'])} placeholder={rest ? t(['اسأل عن محفظتك', 'Ask about your portfolio']) : t(['خلصت أسئلة النهارده', 'No questions left today'])} onChange={e => setText(e.target.value)} /><button className="btn p" disabled={pending || !rest || !text.trim()}>{t(['اسأل', 'Ask'])}</button></form> : null}
    {ready && agreed ? <p className="s mb">{t([`فاضل ${rest} من ${limit} سؤال مكتوب النهارده. الأسئلة الجاهزة مفتوحة.`, `${rest} of ${limit} typed questions left today. Ready questions are unlimited.`])}</p> : null}
    <div className="chips">{READY.map(([k, name]) => <button key={k} type="button" className="btn t" disabled={pending} onClick={() => ask(t(name), () => askReady(k))}>{t(name)}</button>)}</div>
  </>;
}
export function Agree({ lang }: { lang: Lang }) {
  const t = tr(lang), a = useAction(lang), [yes, setYes] = useState(false);
  return <section className="card gap"><h2>{t(['عايز تكتب أسئلتك بنفسك؟', 'Want to type your own questions?'])}</h2><label className="agree"><input type="checkbox" checked={yes} onChange={e => setYes(e.target.checked)} /><span>{t(CONSENT)}</span></label><div className="act"><button className="btn p" disabled={!yes || a.pending} onClick={() => a.run(() => agreeAssistant(true))}>{t(['شغّل الكتابة', 'Turn on typing'])}</button></div><Problem text={a.error} /></section>;
}
export function TurnOff({ lang }: { lang: Lang }) {
  const a = useAction(lang);
  return <><button className="btn t" disabled={a.pending} onClick={() => a.run(() => agreeAssistant(false))}>{tr(lang)(['اقفل الكتابة واسحب موافقتي', 'Turn off typing and withdraw consent'])}</button><Problem text={a.error} /></>;
}
