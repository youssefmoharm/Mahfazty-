'use client';
import Link from 'next/link';
import { Fragment, useEffect, useRef, useState } from 'react';
import { agreeAssistant, askReady, deleteChat, editMemory, forget, setMemory, stopAssistant } from '@/app/actions/assistant';
import { READY } from '@/lib/assistant';
import { CHAT_CONSENT, NATURE, natureOf, type Card } from '@/lib/chat';
import { dateText, tr, type Lang } from '@/lib/i18n';
import { Problem, useAction } from './buttons';
import { QUESTION } from './find';
import { Icon } from './icons';

export interface Shown { id: string; role: 'user' | 'assistant'; content: string; date: string; cards: Card[]; error?: string; noted?: string[]; waiting?: boolean; ready?: boolean }

function Figures({ cards, lang }: { cards: Card[]; lang: Lang }) {
  const t = tr(lang);
  return <>{cards.map((a, i) => <section className="card" key={i}><div className="head"><h2>{a.title}</h2><span className="s">{t(NATURE[a.nature])}</span></div>{a.big ? <p className={`total n${a.tone ? ` ${a.tone}` : ''}`}><bdi>{a.big}</bdi></p> : null}
    {a.rows.length ? <dl>{a.rows.map(([k, v], j) => <Fragment key={j}><dt>{k}</dt><dd className="n"><bdi>{v}</bdi></dd></Fragment>)}</dl> : null}{a.note ? <p className="s mt-s">{a.note}</p> : null}<Link className="back" href={a.href}>{t(['شوف التفاصيل', 'See the details'])}</Link></section>)}</>;
}
const bold = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x));
/** Paragraphs, lists and bold; everything else the model writes stays plain text. */
function Words({ text }: { text: string }) {
  const out: React.ReactNode[] = []; let list: string[] = [];
  const close = () => { if (list.length) out.push(<ul key={out.length}>{list.map((x, i) => <li key={i}>{bold(x)}</li>)}</ul>); list = []; };
  for (const line of text.split('\n')) { const item = /^\s*[-*•]\s+(.*)/.exec(line); if (item) list.push(item[1]!); else { close(); if (line.trim()) out.push(<p key={out.length}>{bold(line)}</p>); } }
  close(); return <div className="words" dir="auto">{out}</div>;
}

/** The whole conversation screen: past conversations beside it on a computer, and behind one button on a phone. */
export function Assistant({ lang, today, ready, agreed, left, limit, chat, others }: { others: { id: string; title: string }[]; lang: Lang; today: string; ready: boolean; agreed: boolean; left: number; limit: number; chat: { id: string; messages: Shown[] } | null }) {
  const t = tr(lang), [list, setList] = useState<Shown[]>(chat?.messages ?? []), [id, setId] = useState(chat?.id ?? null), [text, setText] = useState(''), [rest, setRest] = useState(left), [busy, setBusy] = useState(false), [all, setAll] = useState(false), end = useRef<HTMLDivElement>(null), stop = useRef<AbortController>(null), on = ready && agreed;
  useEffect(() => { if (list.length) end.current?.scrollIntoView({ block: 'end' }); }, [list]);
  useEffect(() => () => stop.current?.abort(), []);
  // A question typed in the search arrives in the box, ready to send. Nothing is sent by itself.
  useEffect(() => { const take = () => { const q = sessionStorage.getItem(QUESTION); if (q) { sessionStorage.removeItem(QUESTION); setText(q); } }; take(); window.addEventListener(QUESTION, take); return () => window.removeEventListener(QUESTION, take); }, []);
  const start = (question: string, x: Partial<Shown>) => { const key = crypto.randomUUID(); setList(l => [...l, { id: `q${key}`, role: 'user', content: question, date: today, cards: [], ready: x.ready }, { id: key, role: 'assistant', content: '', date: today, cards: [], waiting: true, ...x }]); return (change: (m: Shown) => Partial<Shown>) => setList(l => l.map(m => (m.id === key ? { ...m, ...change(m) } : m))); };
  const lost = t(['ماوصلناش للموقع. حدّث الصفحة وجرّب تاني.', 'We could not reach the app. Reload the page and try again.']);

  async function local(key: string, name: string) {
    const topic = READY.find(r => r[0] === key)![2].topic; setBusy(true); const change = start(name, { ready: true });
    try { const cards = (await askReady(key)).map(a => ({ ...a, nature: natureOf(topic) })); change(() => ({ cards, waiting: false })); } catch { change(() => ({ error: lost, waiting: false })); }
    setBusy(false);
  }
  async function send(question: string) {
    setBusy(true); setText(''); const change = start(question, {}); stop.current = new AbortController();
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat: id, text: question }), signal: stop.current.signal });
      if (!r.ok || !r.body) { const x = (await r.json().catch(() => ({}))) as { error?: string; kind?: string }; if (x.kind === 'limit') setRest(0); change(() => ({ error: x.error ?? lost, waiting: false })); setBusy(false); return; }
      setRest(n => Math.max(0, n - 1)); const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buffer = '';
      for (;;) {
        const { done, value } = await reader.read(); if (done) break; buffer += value; const lines = buffer.split('\n'); buffer = lines.pop()!;
        for (const line of lines) {
          const x = JSON.parse(line) as { text?: string; redo?: true; cards?: Card[]; noted?: string; done?: string; error?: string };
          if (x.redo) change(() => ({ content: '' })); if (x.text) change(m => ({ content: m.content + x.text })); if (x.cards) change(m => ({ cards: [...m.cards, ...x.cards!] })); if (x.noted) change(m => ({ noted: [...(m.noted ?? []), x.noted!] })); if (x.error) change(() => ({ error: x.error }));
          if (x.done && !id) { setId(x.done); window.history.replaceState(null, '', `/assistant/${x.done}`); }
        }
      }
    } catch { if (!stop.current?.signal.aborted) change(() => ({ error: lost })); }
    change(() => ({ waiting: false })); setBusy(false);
  }
  const fresh = () => { stop.current?.abort(); setList([]); setId(null); window.history.replaceState(null, '', '/assistant'); };

  const locked = ready && !agreed, ask = (k: string, name: string) => void (on && rest ? send(name) : local(k, name));
  const recent = others.length ? <section className="recent"><p>{t(['محادثات قبل كده', 'Earlier conversations'])}</p>{others.map(c => <Link key={c.id} href={`/assistant/${c.id}`}><bdi dir="auto">{c.title}</bdi></Link>)}</section> : null;
  const links = <><Link href="/assistant/chats" aria-label={t(['محادثاتك', 'Conversations'])}><Icon n="history" size={20} /><span>{t(['محادثاتك', 'Conversations'])}</span></Link><Link href="/assistant/memory" aria-label={t(['اللي فاكره عنك', 'What it remembers'])}><Icon n="memory" size={20} /><span>{t(['اللي فاكره عنك', 'What it remembers'])}</span></Link></>;
  return <div className={`chat${list.length ? ' going' : ''}`}>
    <header className="chathead"><div><h1>{t(['المساعد', 'Assistant'])}</h1><p className="s">{t(['بيرد من سجلاتك، ومش بيقولك تشتري أو تبيع إيه.', 'Answers from your records. It does not tell you what to buy or sell.'])}</p></div><nav className="chatlinks" aria-label={t(['المساعد', 'Assistant'])}>{list.length ? <button type="button" onClick={fresh} aria-label={t(['محادثة جديدة', 'New conversation'])}><Icon n="plus" size={20} /><span>{t(['محادثة جديدة', 'New conversation'])}</span></button> : null}{links}</nav></header>
    <div className="chatbody">
      {list.length ? null : <div className="welcome">{locked ? <Agree lang={lang} /> : <><span className="tile big-tile"><Icon n="chat" size={30} /></span><h2>{t(['عايز تعرف إيه عن فلوسك؟', 'What do you want to know about your money?'])}</h2>{ready ? null : <p className="s">{t(['الكلام الحر مع المساعد هيشتغل قريب. الأسئلة الجاهزة شغالة دلوقتي.', 'Free conversation is coming soon. The ready questions work now.'])}</p>}</>}
        <div className={all ? 'asks all' : 'asks'}>{READY.map(([k, name]) => <button key={k} type="button" disabled={busy} aria-busy={busy} onClick={() => ask(k, t(name))}>{t(name)}</button>)}</div><button type="button" className="moreasks" onClick={() => setAll(true)}>{t(['أسئلة أكتر', 'More questions'])}</button>{recent}</div>}
      <div className="talk" aria-live="polite" aria-busy={busy}>{list.map((m, i) => <Fragment key={m.id}>{m.date !== (list[i - 1]?.date ?? today) ? <p className="s day">{dateText(m.date, lang)}</p> : null}
      {m.role === 'user' ? <p className="q" dir="auto">{m.content}</p> : <div className="turn">
        {m.content ? <Words text={m.content} /> : m.waiting ? <p className="s">{m.cards.length ? t(['بكتب الرد…', 'Writing…']) : t(['ثانية واحدة…', 'One moment…'])}</p> : null}
        {m.cards.length ? m.ready ? <Figures cards={m.cards} lang={lang} /> : <details className="from"><summary>{m.date === today ? t(['الأرقام دي جت منين؟', 'Where do these figures come from?']) : t([`الأرقام زي ما كانت يوم ${dateText(m.date, lang)}`, `The figures as they were on ${dateText(m.date, lang)}`])}</summary><Figures cards={m.cards} lang={lang} /></details> : null}
        {m.noted?.map(n => <p className="s" key={n}>{t(['هفتكر: ', 'I will remember: '])}{n} <Link className="back" href="/assistant/memory">{t(['عدّل', 'Edit'])}</Link></p>)}
        {m.error ? <p className="err">{m.error}</p> : null}</div>}</Fragment>)}<div ref={end} /></div>
    </div>
    <div className="chatfoot">{list.length && !(on && rest) ? <div className="chips">{READY.map(([k, name]) => <button key={k} type="button" className="pill" disabled={busy} aria-busy={busy} onClick={() => ask(k, t(name))}>{t(name)}</button>)}</div> : null}
    {on ? <form className="askbar" onSubmit={e => { e.preventDefault(); if (text.trim() && !busy) void send(text.trim()); }}><textarea rows={1} value={text} maxLength={1000} disabled={!rest} dir="auto" aria-label={t(['رسالتك', 'Your message'])} placeholder={rest ? t(['اكتب رسالتك', 'Write a message']) : t(['خلصت رسايل النهارده', 'No messages left today'])} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form!.requestSubmit(); } }} />
      {busy ? <button type="button" className="sendbtn" aria-label={t(['وقّف', 'Stop'])} onClick={() => stop.current?.abort()}><Icon n="stop" /></button> : <button className="sendbtn" aria-label={t(['ابعت', 'Send'])} disabled={!rest || !text.trim()}><Icon n="send" /></button>}</form> : null}
    {on && rest < 8 ? <p className="s">{t([`فاضل ${rest} من ${limit} رسالة النهارده.`, `${rest} of ${limit} messages left today.`])}</p> : null}
    </div>
  </div>;
}

export function Agree({ lang }: { lang: Lang }) {
  const t = tr(lang), a = useAction(lang), [yes, setYes] = useState(false);
  return <section className="card agreebox"><h2>{t(['قبل ما نبدأ كلام', 'Before we start talking'])}</h2><label className="agree"><input type="checkbox" checked={yes} onChange={e => setYes(e.target.checked)} /><span>{t(CHAT_CONSENT)}</span></label><p className="s mt-s">{t(['لو مش عايز، استخدم الأسئلة الجاهزة تحت. دي مش بتبعت حاجة برّه محفظتى.', 'If you would rather not, use the ready questions below. They send nothing outside Mahfazty.'])}</p><div className="act gap"><button className="btn p" disabled={!yes || a.pending} aria-busy={a.pending} onClick={() => a.run(agreeAssistant)}>{t(['موافق، ابدأ', 'I agree, start'])}</button></div><Problem text={a.error} /></section>;
}
/** A button that asks once more before it deletes or turns something off. */
export function Sure({ lang, name, sure, what, id }: { lang: Lang; name: string; sure: string; what: 'chat' | 'chats' | 'memory' | 'memories' | 'stop'; id?: string }) {
  const a = useAction(lang), [armed, arm] = useState(false), go = { chat: () => deleteChat(id!), chats: () => deleteChat(null), memory: () => forget(id!), memories: () => forget(null), stop: stopAssistant }[what];
  return <><button type="button" className="btn d t" disabled={a.pending} aria-busy={a.pending} onClick={() => (armed ? a.run(go, () => { arm(false); a.router.refresh(); }) : arm(true))}>{armed ? sure : name}</button><Problem text={a.error} /></>;
}
export function MemoryRow({ id, note, date, lang }: { id: string; note: string; date: string; lang: Lang }) {
  const t = tr(lang), a = useAction(lang), [open, setOpen] = useState(false), [v, setV] = useState(note);
  return <div className="alert" style={{ '--c': 'var(--information)' } as React.CSSProperties}>{open ? <form className="filters" style={{ margin: 0 }} onSubmit={e => { e.preventDefault(); a.run(() => editMemory(id, v), () => { setOpen(false); a.router.refresh(); }); }}><input value={v} maxLength={300} aria-label={t(['اللي فاكره', 'What it remembers'])} onChange={e => setV(e.target.value)} autoFocus /><button className="btn p" disabled={a.pending} aria-busy={a.pending}>{t(['احفظ', 'Save'])}</button></form> : <div><b dir="auto">{note}</b><p className="s">{date}</p></div>}
    <div className="act">{open ? null : <button type="button" className="btn t" onClick={() => setOpen(true)}>{t(['عدّل', 'Edit'])}</button>}<Sure lang={lang} what="memory" id={id} name={t(['انسى دي', 'Forget this'])} sure={t(['أكّد', 'Confirm'])} /></div><Problem text={a.error} /></div>;
}
export function MemorySwitch({ on, lang }: { on: boolean; lang: Lang }) {
  const t = tr(lang), a = useAction(lang);
  return <><label className="agree"><input type="checkbox" checked={on} disabled={a.pending} aria-busy={a.pending} onChange={e => { const next = e.target.checked; a.run(() => setMemory(next)); }} /><span>{t(['خلي المساعد يفتكر أهدافي وتفضيلاتي من محادثة للتانية. لو قفلتها، مش هيحفظ حاجة جديدة ومش هيستخدم اللي محفوظ.', 'Let the assistant remember my goals and preferences between conversations. If you turn this off, it saves nothing new and does not use what is saved.'])}</span></label><Problem text={a.error} /></>;
}
