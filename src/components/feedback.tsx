'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { sendFeedback, settleReport } from '@/app/actions/feedback';
import { KINDS, type FeedbackKind } from '@/lib/feedback';
import { tr, type Lang } from '@/lib/i18n';
import { Problem, useAction } from './buttons';
import { Icon } from './icons';

/** In the top bar of every page, so a problem is reported from where it happened. */
export function Feedback({ lang }: { lang: Lang }) {
  const t = tr(lang), path = usePathname(), a = useAction(lang), box = useRef<HTMLDialogElement>(null), [kind, setKind] = useState<FeedbackKind>('problem'), [message, setMessage] = useState(''), [reply, setReply] = useState(false), [sent, setSent] = useState(false), [open, setOpen] = useState(false);
  useEffect(() => { if (open) box.current!.showModal(); }, [open]);
  const name = t(['بلّغ عن مشكلة أو اقترح', 'Report a problem or suggest something']);
  return <><button type="button" className="iconbtn" aria-haspopup="dialog" aria-label={name} title={name} onClick={() => { setSent(false); setOpen(true); }}><Icon n="feedback" /></button>
    {open ? <dialog ref={box} className="ask" aria-labelledby="feedback-title" onClose={() => setOpen(false)} onClick={e => { if (e.target === e.currentTarget) box.current!.close(); }}>
      <div className="ghead"><h2 id="feedback-title">{sent ? t(['وصلنا، شكرًا', 'Received, thank you']) : t(['قولنا اللي حصل', 'Tell us what happened'])}</h2><button type="button" className="iconbtn" aria-label={t(['اقفل', 'Close'])} onClick={() => box.current!.close()}><Icon n="close" /></button></div>
      {sent ? <><p role="status">{reply ? t(['هنقراها ونرد عليك على إيميلك.', 'We will read it and answer you by email.']) : t(['هنقراها ونشوف نصلّحها إزاي.', 'We will read it and see how to fix it.'])}</p><div className="act gap"><button type="button" className="btn p" onClick={() => box.current!.close()} autoFocus>{t(['تمام', 'Done'])}</button></div></>
        : <div className="fields"><fieldset><legend>{t(['النوع', 'Kind'])}</legend><div className="pick">{(Object.keys(KINDS) as FeedbackKind[]).map(k => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{t(KINDS[k])}</button>)}</div></fieldset>
          <div className="f"><label htmlFor="feedback-text">{kind === 'idea' ? t(['اقتراحك', 'Your idea']) : t(['إيه اللي حصل، وكنت مستني إيه؟', 'What happened, and what did you expect?'])}</label><textarea id="feedback-text" rows={5} maxLength={2000} value={message} onChange={e => setMessage(e.target.value)} aria-describedby="feedback-what" />
            <span className="s" id="feedback-what">{t(['هيتبعت مع كلامك اسم الصفحة ونوع جهازك بس. أرقامك مش بتتبعت إلا لو كتبتها هنا.', 'Only the page’s name and your kind of device go with it. Your figures are not sent unless you type them here.'])}</span></div>
          <label className="agree"><input type="checkbox" checked={reply} onChange={e => setReply(e.target.checked)} /><span>{t(['عايز رد على إيميلي', 'I would like an answer by email'])}</span></label><Problem text={a.error} />
          <div className="act"><button type="button" className="btn p" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => sendFeedback({ kind, message, page: path, reply }), () => { setSent(true); setMessage(''); })}>{a.pending ? t(['بيتبعت…', 'Sending…']) : t(['ابعت', 'Send'])}</button></div></div>}
    </dialog> : null}</>;
}
export function SettleReport({ id, done, lang }: { id: string; done: boolean; lang: Lang }) {
  const t = tr(lang), a = useAction(lang);
  return <><button type="button" className="btn t" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(() => settleReport(id, !done))}>{done ? t(['افتحه تاني', 'Reopen']) : t(['خلص', 'Done'])}</button><Problem text={a.error} /></>;
}
