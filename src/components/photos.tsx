'use client';
import { useRef, useState } from 'react';
import { deletePhoto } from '@/app/actions/tools';
import { tr, type Lang, type Pair } from '@/lib/i18n';
import { Problem, useAction } from './buttons';

const WHY: Record<string, Pair> = {
  type: ['الملف ده مش صورة نعرف نفتحها. جرّب صورة تانية.', 'This file is not a picture we can open. Try another one.'], size: ['الصورة كبيرة قوي.', 'The picture is too large.'],
  many: ['الأصل ده وصل لـ10 صور. امسح صورة الأول.', 'This asset has 10 photos already. Delete one first.'], mine: ['وصلت لـ100 صورة، وده الحد الأقصى.', 'You have reached the limit of 100 photos.'],
  full: ['مساحة الصور المجانية خلصت دلوقتي. باقي محفظتك شغالة عادي.', 'The free space for photos is used up for now. Everything else works as usual.'], failed: ['الصورة ما اتحفظتش. جرّب تاني.', 'The photo was not saved. Try again.'],
};
/** Redraws the picture smaller. That also leaves out the place and device details phones hide inside photos. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    for (const [side, quality] of [[1800, 0.8], [1400, 0.7], [1000, 0.6]] as const) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', quality)); if (b && b.type === 'image/jpeg' && b.size <= 700_000) return b; if (b && side === 1000) return b;
    }
  } finally { URL.revokeObjectURL(url); }
  throw new Error('type');
}
export function Photos({ lang, asset, name, list }: { lang: Lang; asset: string; name: string; list: { id: string; date: string }[] }) {
  const t = tr(lang), a = useAction(lang), pick = useRef<HTMLInputElement>(null), box = useRef<HTMLDialogElement>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [open, setOpen] = useState<number | null>(null), [armed, arm] = useState(false);
  const add = async (files: FileList | null) => {
    if (!files?.length) return; setBusy(true); setError('');
    for (const file of [...files].slice(0, 10)) try {
      const r = await fetch(`/api/photos?asset=${asset}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: await shrink(file).catch(() => { throw new Error('type'); }) }), b = await r.json().catch(() => ({ refused: 'failed' }));
      if (!r.ok) throw new Error(b.refused);
    } catch (e) { setError(t(WHY[e instanceof Error ? e.message : ''] ?? WHY.failed!)); break; }
    setBusy(false); if (pick.current) pick.current.value = ''; a.router.refresh();
  };
  const shown = open === null ? undefined : list[open];
  return <section className="card"><h2>{t(['صور الفواتير', 'Invoice photos'])}</h2>
    {list.length ? <div className="photos">{list.map((p, i) => <button key={p.id} type="button" aria-label={t([`افتح صورة ${i + 1}، ${p.date}`, `Open photo ${i + 1}, ${p.date}`])} onClick={() => { setOpen(i); arm(false); box.current!.showModal(); }}><img src={`/api/photos/${p.id}`} alt="" loading="lazy" /></button>)}</div> : <p className="s">{t(['صوّر الفاتورة أو العقد واحفظهم هنا.', 'Take a photo of the invoice or contract and keep it here.'])}</p>}
    <input ref={pick} type="file" accept="image/*" multiple hidden onChange={e => add(e.target.files)} /><div className="act gap"><button type="button" className="btn" disabled={busy} aria-busy={busy} onClick={() => pick.current!.click()}>{busy ? t(['بتتحفظ…', 'Saving…']) : t(['أضف صورة', 'Add a photo'])}</button><Problem text={error} /></div>
    <p className="s mt-s">{t(['الصور ليك أنت بس. بنحتفظ بنسخة مشفّرة من كل صورة بعيد عن قاعدة البيانات، ولو مسحت صورة نسختها بتتمسح بعد 60 يوم.', 'Only you can see these. An encrypted copy of each photo is kept away from the database, and is deleted 60 days after you delete the photo.'])}</p>
    <dialog ref={box} className="ask photo" aria-label={name} onClose={() => setOpen(null)}>{shown ? <><img src={`/api/photos/${shown.id}`} alt={t([`صورة ${name}`, `Photo of ${name}`])} /><p className="s">{shown.date}</p><Problem text={a.error} /><div className="act"><a className="btn" href={`/api/photos/${shown.id}`} download={`mahfazty-${shown.id.slice(0, 8)}.jpg`}>{t(['نزّلها', 'Download'])}</a>
      <button type="button" className="btn d" disabled={a.pending} aria-busy={a.pending} onClick={() => (armed ? a.run(() => deletePhoto(shown.id), () => { box.current?.close(); a.router.refresh(); }) : arm(true))}>{armed ? t(['أكّد المسح', 'Confirm deletion']) : t(['امسحها', 'Delete'])}</button><button type="button" className="btn" onClick={() => box.current!.close()}>{t(['اقفل', 'Close'])}</button></div></> : null}</dialog></section>;
}
