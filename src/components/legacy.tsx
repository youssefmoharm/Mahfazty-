'use client';
import { useState } from 'react';
import { saveLegacy } from '@/app/actions/legacy';
import { tr, type Lang } from '@/lib/i18n';
import { Problem, useAction } from './buttons';

export function LegacyForm({ lang, things, saved }: { lang: Lang; things: { id: string; name: string; kind: string }[]; saved: { people: string; notes: string; papers: Record<string, string> } }) {
  const t = tr(lang), a = useAction(lang), [people, setPeople] = useState(saved.people), [notes, setNotes] = useState(saved.notes), [papers, setPapers] = useState(saved.papers), [amounts, setAmounts] = useState(true);
  const plain = (p: Record<string, string>) => JSON.stringify(things.map(x => (p[x.id] ?? '').trim())), changed = people.trim() !== saved.people || notes.trim() !== saved.notes || plain(papers) !== plain(saved.papers);
  return <>
    <form className="card" noValidate style={{ maxWidth: 'none' }} onSubmit={e => { e.preventDefault(); a.run(() => saveLegacy(people, notes, papers)); }}>
      <div className="note warn" style={{ marginTop: 0, marginBottom: 18 }}><span>{t(['ماتكتبش هنا كلمات سر أو أرقام سرية أو أرقام كروت. اكتب مكان الحاجة بس.', 'Don’t write passwords, PINs or card numbers here. Only say where things are.'])}</span></div>
      <div className="fields">
        <div className="f"><label htmlFor="l-people">{t(['يكلموا مين', 'Who to contact'])}</label><textarea id="l-people" rows={3} maxLength={1000} dir="auto" value={people} onChange={e => setPeople(e.target.value)} /><span className="s">{t(['مثلًا: المحامي، أو حد فاهم حساباتك.', 'For example: your lawyer, or someone who knows your accounts.'])}</span></div>
        {things.length ? <fieldset><legend>{t(['الورق فين', 'Where the papers are'])}</legend><div className="fields two">{things.map(x => <div className="f" key={x.id}><label htmlFor={`l-${x.id}`} dir="auto">{x.name} <span className="s">{x.kind}</span></label><input id={`l-${x.id}`} maxLength={200} dir="auto" autoComplete="off" value={papers[x.id] ?? ''} placeholder={t(['مثلًا: درج المكتب', 'For example: desk drawer'])} onChange={e => setPapers({ ...papers, [x.id]: e.target.value })} /></div>)}</div></fieldset> : <p className="s">{t(['لما تضيف أصول، هتقدر تكتب ورق كل واحد فين.', 'Once you add assets, you can say where the papers of each one are.'])}</p>}
        <div className="f"><label htmlFor="l-notes">{t(['ملاحظات', 'Notes'])}</label><textarea id="l-notes" rows={5} maxLength={3000} dir="auto" value={notes} onChange={e => setNotes(e.target.value)} /></div>
      </div>
      <Problem text={a.error} /><div className="act"><button className="btn p" disabled={a.pending || !changed}>{a.pending ? t(['بيتحفظ…', 'Saving…']) : changed ? t(['احفظ', 'Save']) : t(['محفوظ', 'Saved'])}</button></div>
    </form>
    <section className="card" style={{ marginTop: 20 }}><h2>{t(['نزّل الملف', 'Download the file'])}</h2>
      <label className="agree"><input type="checkbox" checked={amounts} onChange={e => setAmounts(e.target.checked)} /><span>{t(['اكتب المبالغ والكميات في الملف', 'Include amounts and quantities'])}</span></label>
      {changed ? <p className="s" style={{ marginTop: 10 }}>{t(['احفظ الأول عشان اللي كتبته دلوقتي يبقى في الملف.', 'Save first, so what you just wrote is in the file.'])}</p> : null}
      <div className="act gap">{(['ar', 'en'] as const).map((l, i) => <a key={l} className={`btn${i ? '' : ' p'}`} href={`/api/legacy?lang=${l}&amounts=${amounts ? 'yes' : 'no'}`} download>{l === 'ar' ? t(['PDF بالعربي', 'PDF in Arabic']) : t(['PDF بالإنجليزي', 'PDF in English'])}</a>)}</div>
      <p className="s" style={{ marginTop: 12 }}>{t(['الملف مش عليه كلمة سر، فاحتفظ بيه في مكان أمين. نزّل نسخة جديدة لما حاجة تتغير. وهو مش وصية، فاسأل محامي لو عايز تعمل واحدة.', 'The file has no password, so keep it somewhere safe. Download a new one when things change. It is not a will; ask a lawyer if you want to make one.'])}</p></section></>;
}
