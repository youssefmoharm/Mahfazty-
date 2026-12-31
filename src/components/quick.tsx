'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { agreeQuick, stopQuick } from '@/app/actions/assistant';
import type { View } from '@/lib/format';
import { CATEGORY, tr } from '@/lib/i18n';
import { QUICK_CONSENT, fill, hear, type Filled, type Heard } from '@/lib/quick';
import type { Market, Portfolio } from '@/lib/types';
import { AssetForm } from './asset-form';
import { Problem, useAction } from './buttons';
import { TxForm } from './tx-form';

const LONGEST = 30_000, KINDS = ['audio/webm', 'audio/mp4', 'audio/ogg'];
export function QuickEntry({ portfolio, market, view, today, counts, ready, agreed }: { portfolio: Portfolio; market: Market; view: View; today: string; counts: Record<string, number>; ready: boolean; agreed: boolean }) {
  const t = tr(view.lang), [text, setText] = useState(''), [state, setState] = useState<'idle' | 'recording' | 'busy'>('idle'), [error, setError] = useState(''), [got, setGot] = useState<{ key: number; filled: Filled; sure: boolean } | null>(null), [ask, setAsk] = useState(false), [yes, setYes] = useState(false), a = useAction(view.lang);
  const recorder = useRef<MediaRecorder | null>(null), result = useRef<HTMLDivElement>(null), gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; recorder.current?.stream.getTracks().forEach(x => x.stop()); }; }, []);
  useEffect(() => { if (got) result.current?.focus(); }, [got]);
  const lost = t(['ماوصلناش للموقع. حدّث الصفحة وجرّب تاني.', 'We could not reach the app. Reload the page and try again.']);

  async function send(body: Blob | string): Promise<{ text?: string; heard?: Heard; error?: string }> {
    try { const r = await fetch('/api/quick', { method: 'POST', headers: { 'content-type': typeof body === 'string' ? 'application/json' : body.type }, body }); return await r.json(); } catch { return { error: lost }; }
  }
  async function read(sentence: string) {
    setError(''); setGot(null); const s = sentence.trim(); if (!s) { setError(t(['اكتب جملة الأول.', 'Type a sentence first.'])); return setState('idle'); }
    const own = hear(s, today); let heard = own?.heard, sure = own?.sure ?? false, trouble = '';
    // Only a sentence the rules can't finish is sent out, and only after the person has agreed.
    if (!sure && ready && agreed) { setState('busy'); const r = await send(JSON.stringify({ text: s })); if (r.heard) { heard = r.heard; sure = true; } else trouble = r.error ?? ''; }
    setState('idle'); if (gone.current) return;
    if (!heard) return setError(trouble || t(['مافهمناش الجملة. جرّب زي الأمثلة، أو ضيف من الصفحة العادية.', 'We did not understand that. Try it like the examples, or use the usual page.']));
    setGot({ key: Date.now(), filled: fill(heard, s, portfolio, id => counts[id] ?? 0, today), sure });
  }
  async function speak() {
    if (state === 'recording') return recorder.current?.stop();
    if (!agreed) return setAsk(true);
    setError(''); setGot(null);
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) return setError(t(['المتصفح ده مش بيسجّل صوت. اكتب الجملة.', 'This browser can’t record. Type the sentence.']));
    let stream: MediaStream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return setError(t(['المايك مقفول. اسمح بيه من إعدادات المتصفح، أو اكتب الجملة.', 'The microphone is blocked. Allow it in the browser’s settings, or type the sentence.'])); }
    if (gone.current) return stream.getTracks().forEach(x => x.stop());
    const kind = KINDS.find(k => MediaRecorder.isTypeSupported(k)), r = new MediaRecorder(stream, { ...(kind ? { mimeType: kind } : {}), audioBitsPerSecond: 48000 }), parts: Blob[] = []; recorder.current = r;
    const timer = setTimeout(() => r.state === 'recording' && r.stop(), LONGEST);
    r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    r.onstop = async () => {
      clearTimeout(timer); stream.getTracks().forEach(x => x.stop()); if (gone.current) return; setState('busy');
      const x = await send(new Blob(parts, { type: (r.mimeType || kind || 'audio/webm').split(';')[0]! })); if (gone.current) return;
      if (x.text) { setText(x.text); return void read(x.text); }
      setState('idle'); setError(x.error ?? t(['ماسمعناش حاجة. قرّب من المايك وجرّب تاني.', 'We did not hear anything. Move closer and try again.']));
    };
    r.start(); setState('recording');
  }
  const examples = view.lang === 'ar' ? ['اشتريت 5 جرام دهب عيار 21 بـ 30,000', 'سحبت 500 جنيه امبارح', 'بعت 10 أسهم CIB بـ 900'] : ['Bought 5 grams of 21k gold for 30,000', 'Withdrew 500 pounds yesterday', 'Sold 10 shares of CIB for 900'], filled = got?.filled;
  return <>
    <section className="card mb"><form noValidate style={{ maxWidth: 'none' }} onSubmit={e => { e.preventDefault(); if (state === 'idle') void read(text); }}>
      <div className="f"><label htmlFor="q-text">{t(['حصل إيه؟', 'What happened?'])}</label><textarea id="q-text" rows={3} maxLength={300} dir="auto" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form!.requestSubmit(); } }} /></div>
      <div className="act mt"><button className="btn p" disabled={state !== 'idle'}>{state === 'busy' ? t(['لحظة…', 'One moment…']) : t(['املى البيانات', 'Fill in the form'])}</button>
        {ready ? <button type="button" className={`btn${state === 'recording' ? ' d' : ''}`} aria-pressed={state === 'recording'} disabled={state === 'busy'} aria-busy={state === 'busy'} onClick={() => void speak()}>{state === 'recording' ? t(['بنسمعك، دوس لما تخلص', 'Listening. Press when done']) : t(['قولها بصوتك', 'Say it'])}</button> : null}</div>
      <div role="status">{error ? <p className="err">{error}</p> : null}</div></form>
      <div className="act gap" aria-label={t(['أمثلة', 'Examples'])} role="group">{examples.map(x => <button key={x} type="button" className="pill" disabled={state !== 'idle'} onClick={() => { setText(x); void read(x); }}>{x}</button>)}</div>
      {ready && agreed ? <details className="more mt"><summary>{t(['الخصوصية', 'Privacy'])}</summary><p className="s">{t(QUICK_CONSENT)}</p><div className="act gap"><button type="button" className="btn d t" disabled={a.pending} aria-busy={a.pending} onClick={() => a.run(stopQuick)}>{t(['وقّف الصوت والإرسال', 'Turn voice and sending off'])}</button><Problem text={a.error} /></div></details> : null}</section>
    {ready && !agreed && (ask || (got && !got.sure) || error) ? <section className="card mb"><h2>{t(['تشغّل الصوت والجمل الصعبة؟', 'Turn on voice and harder sentences?'])}</h2><label className="agree"><input type="checkbox" checked={yes} onChange={e => setYes(e.target.checked)} /><span>{t(QUICK_CONSENT)}</span></label><p className="s mt-s">{t(['من غير موافقة، الجمل البسيطة شغالة وبتتقري على جهازك بس.', 'Without agreeing, simple sentences still work and are read on your device only.'])}</p><div className="act gap"><button type="button" className="btn p" disabled={!yes || a.pending} aria-busy={a.pending} onClick={() => a.run(agreeQuick, () => { setAsk(false); setError(''); a.router.refresh(); })}>{t(['شغّلها', 'Turn it on'])}</button><Problem text={a.error} /></div></section> : null}
    {filled ? <section className="card" ref={result} tabIndex={-1} aria-label={t(['راجع البيانات', 'Check the details'])}>
      {filled.form === 'none' ? <><h2>{t(filled.why === 'debt' ? ['مالقيناش الالتزام ده عندك', 'We could not find that debt'] : filled.why === 'cash' ? ['محتاج حساب نقدي الأول', 'You need a cash account first'] : filled.why === 'savings' ? ['الشهادات والجمعيات ليها صفحتها', 'Certificates and circles have their own page'] : ['مالقيناش الأصل ده عندك', 'We could not find that asset'])}</h2><div className="act"><Link className="btn p" href={filled.why === 'savings' ? '/assets/new/savings' : filled.why === 'debt' ? '/transactions/new?type=borrow' : filled.why === 'cash' ? '/assets/new/cash' : '/assets/new'}>{t(['ضيفه', 'Add it'])}</Link><Link className="btn" href="/transactions/new">{t(['سجّل معاملة', 'Record a transaction'])}</Link></div></>
        : <><h2>{filled.form === 'asset' ? `${t(['أضف: ', 'Add: '])}${t(CATEGORY[filled.category])}` : t(['سجّل معاملة', 'Record a transaction'])}</h2><p className="s mb">{t(got!.sure ? ['راجع البيانات قبل ما تحفظ. لسه مفيش حاجة اتسجلت.', 'Check this before you save. Nothing is recorded yet.'] : ['فيه حاجة ناقصة أو مش واضحة. كمّلها وراجع قبل ما تحفظ.', 'Something is missing or unclear. Complete it and check before you save.'])}{filled.form === 'asset' && filled.unlinked ? ` ${t(['الإضافة دي مش هتخصم من حسابك، فسجّل السحب لوحده.', 'This does not take money out of your account, so record the withdrawal separately.'])}` : ''}</p>
          {filled.form === 'asset' ? <AssetForm key={got!.key} category={filled.category} start={filled.values} {...{ portfolio, market, view, today }} /> : <TxForm key={got!.key} start={filled.values} back="/quick" flat {...{ portfolio, market, view, today }} />}</>}
    </section> : null}</>;
}
