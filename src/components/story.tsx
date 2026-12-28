'use client';
import { useEffect, useRef, useState } from 'react';
import { tr, type Lang } from '@/lib/i18n';
import type { Fact } from '@/lib/year';

const W = 1080, H = 1920, C = { back: '#0B201A', glow: '#1C3A30', line: '#2C4A3F', text: '#F4EFE6', soft: '#B9C4BD', gold: '#D9B36C' };
/** The year as one tall picture, drawn in the browser. The person sees every word of it before it goes anywhere. */
export function StoryPicture({ lang, year, span, facts }: { lang: Lang; year: number; span: string; facts: Fact[] }) {
  const t = tr(lang), canvas = useRef<HTMLCanvasElement>(null), [off, setOff] = useState<string[]>([]), [note, setNote] = useState(''), shown = facts.filter(x => !off.includes(x.key)).slice(0, 6), key = shown.map(x => x.key).join();
  useEffect(() => {
    let stop = false;
    void (async () => {
      const c = canvas.current!, g = c.getContext('2d')!, rtl = lang === 'ar', head = rtl ? 'Alexandria, Cairo, sans-serif' : 'Figtree, sans-serif', body = rtl ? 'Cairo, sans-serif' : 'Figtree, sans-serif';
      await Promise.allSettled([document.fonts.load(`700 60px ${head}`, 'سنة 2026 Year'), document.fonts.load(`600 40px ${body}`, 'سنة Year')]); if (stop) return;
      const x = rtl ? W - 96 : 96, put = (s: string, y: number, font: string, color: string, width = W - 192) => {
        g.font = font; g.fillStyle = color; g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = rtl ? 'right' : 'left'; let line = '', at = y; const size = Number(/(\d+)px/.exec(font)![1]) * 1.4;
        for (const w of s.split(' ')) { if (line && g.measureText(`${line} ${w}`).width > width) { g.fillText(line, x, at); at += size; line = w; } else line = line ? `${line} ${w}` : w; }
        g.fillText(line, x, at); return at;
      };
      g.fillStyle = C.back; g.fillRect(0, 0, W, H);
      const glow = g.createLinearGradient(rtl ? 0 : W, 0, W / 2, 900); glow.addColorStop(0, C.glow); glow.addColorStop(1, C.back); g.fillStyle = glow; g.beginPath(); g.moveTo(rtl ? 0 : W, 0); g.lineTo(rtl ? 640 : W - 640, 0); g.lineTo(rtl ? 0 : W, 1000); g.fill();
      put(t(['سنتي مع فلوسي', 'My money year']), 190, `700 76px ${head}`, C.text); put(span, 260, `600 38px ${body}`, C.gold);
      const step = Math.min(270, 1400 / Math.max(1, shown.length)); let y = 380;
      for (const f of shown) {
        g.strokeStyle = C.line; g.lineWidth = 2; g.beginPath(); g.moveTo(96, y); g.lineTo(W - 96, y); g.stroke();
        g.save(); g.font = `700 92px ${/[؀-ۿ]/.test(f.big) ? head : 'Figtree, sans-serif'}`; g.fillStyle = f.tone === 'down' ? C.soft : C.gold; g.direction = 'ltr'; g.textAlign = rtl ? 'right' : 'left'; g.fillText(f.big, x, y + 110); g.restore();
        put(t(f.text), y + 172, `600 38px ${body}`, C.text); y += step;
      }
      put(t(['محفظتى', 'Mahfazty']), H - 110, `700 44px ${head}`, C.text); put(t(['من غير مبالغ', 'No amounts shown']), H - 58, `600 30px ${body}`, C.soft);
    })();
    return () => { stop = true; };
    // Drawn again only when what it says changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, lang, span]);
  const file = () => new Promise<File | null>(done => canvas.current!.toBlob(b => done(b ? new File([b], `mahfazty-${year}.png`, { type: 'image/png' }) : null), 'image/png'));
  const save = async () => { const f = await file(); if (!f) return; const a = document.createElement('a'), url = URL.createObjectURL(f); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); setNote(t(['اتحفظت على جهازك.', 'Saved to your device.'])); };
  const share = async () => {
    const f = await file(); if (!f) return;
    if (!navigator.canShare?.({ files: [f] })) return save();
    // Closing the share sheet is a choice, not a problem.
    try { await navigator.share({ files: [f] }); } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) await save(); }
  };
  return <div className="storybox"><canvas ref={canvas} width={W} height={H} role="img" aria-label={t(['صورة حكاية السنة: ', 'Picture of the year: ']) + shown.map(f => `${f.big} ${t(f.text)}`).join(t(['، ', ', ']))} />
    <div><h2>{t(['صورة تشاركها', 'A picture to share'])}</h2><p className="s mb">{t(['نسب وأعداد بس، من غير أي مبلغ. شيل اللي مش عايز حد يشوفه.', 'Only percentages and counts, never an amount. Untick anything you would rather keep to yourself.'])}</p>
      <fieldset className="picks tight"><legend className="sr">{t(['إيه اللي يظهر', 'What to show'])}</legend>{facts.map(f => <label key={f.key} className="pickline"><input type="checkbox" checked={!off.includes(f.key)} onChange={e => setOff(e.target.checked ? off.filter(k => k !== f.key) : [...off, f.key])} /><span><b><bdi>{f.big}</bdi></b> {t(f.text)}</span></label>)}</fieldset>{facts.length - off.length > 6 ? <p className="s mb">{t(['الصورة بتاخد أول 6.', 'The picture takes the first six.'])}</p> : null}
      <div className="act"><button type="button" className="btn p" disabled={!shown.length} onClick={() => void share()}>{t(['شاركها', 'Share it'])}</button><button type="button" className="btn" disabled={!shown.length} onClick={() => void save()}>{t(['نزّلها', 'Download it'])}</button></div><p className="s" role="status">{note}</p></div></div>;
}
