'use client';
import { useEffect, useRef, useState } from 'react';
import { tr, dateText, shiftDay, type Lang, type Pair } from '@/lib/i18n';

export interface Point { date: string; value: number; label: string }
const RANGES: [string, Pair, (today: string) => string][] = [
  ['1W', ['أسبوع', '1W'], t => shiftDay(t, -7)], ['1M', ['شهر', '1M'], t => shiftDay(t, -30)], ['3M', ['3 شهور', '3M'], t => shiftDay(t, -91)], ['6M', ['6 شهور', '6M'], t => shiftDay(t, -182)],
  ['YTD', ['السنة دي', 'YTD'], t => `${Number(t.slice(0, 4)) - 1}-12-31`], ['1Y', ['سنة', '1Y'], t => shiftDay(t, -365)], ['ALL', ['الكل', 'All'], () => ''],
];
const H = 200, day = (d: string) => Date.parse(d) / 864e5;

/** Net worth over time. `plain` is the landing page's monthly example, without filters. Days without a record are drawn as a dashed line, never filled in. */
export function NetWorthChart({ points, today, lang, hide, plain }: { points: Point[]; today: string; lang: Lang; hide: boolean; plain?: boolean }) {
  const t = tr(lang), box = useRef<HTMLDivElement>(null), [w, setW] = useState(600), [range, setRange] = useState('ALL'), [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(e!.contentRect.width)); o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  const from = RANGES.find(r => r[0] === range)![2](today), s = points.filter(p => p.date >= from), first = s[0]!, last = s[s.length - 1]!;
  const values = s.map(p => p.value), lo = Math.min(...values), hi = Math.max(...values), pad = (hi - lo || Math.abs(hi) || 1) * 0.12, a = lo - pad, b = hi + pad, span = day(last.date) - day(first.date) || 1;
  const X = (p: Point) => s.length === 1 ? w - 7 : ((day(p.date) - day(first.date)) / span) * (w - 14) + 7, Y = (v: number) => H - 14 - ((v - a) / (b - a)) * (H - 34);
  const runs: Point[][] = [], gaps: [Point, Point][] = [];
  s.forEach((p, i) => { const was = s[i - 1]; if (!was || (!plain && day(p.date) - day(was.date) > 1)) { runs.push([]); if (was) gaps.push([was, p]); } runs[runs.length - 1]!.push(p); });
  const path = (r: Point[]) => r.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)} ${Y(p.value).toFixed(1)}`).join('');
  const short = (v: number) => (hide ? '' : (v < 0 ? '−' : '') + (Math.abs(v) >= 1e6 ? `${(Math.abs(v) / 1e6).toFixed(2)}M` : Math.round(Math.abs(v)).toLocaleString('en-US')));
  const on = at === null ? null : s[at] ?? null, line = 'var(--chart-net-worth)';
  const move = (x: number) => { const r = box.current!.getBoundingClientRect(); let best = 0; s.forEach((p, i) => { if (Math.abs(X(p) - (x - r.left)) < Math.abs(X(s[best]!) - (x - r.left))) best = i; }); setAt(best); };
  return (
    <>
      {plain ? null : <div className="ranges" role="group" aria-label={t(['الفترة', 'Period'])}>{RANGES.map(([k, n]) => <button key={k} type="button" aria-pressed={range === k} onClick={() => { setRange(k); setAt(null); }}>{t(n)}</button>)}</div>}
      <div ref={box} className="plot" style={{ height: H }} onPointerMove={e => move(e.clientX)} onPointerLeave={() => setAt(null)}>
        <svg role="img" aria-label={hide ? t(['رسم صافي الثروة، والمبالغ مخفية', 'Net worth chart, amounts hidden']) : t([`صافي الثروة من ${first.label} يوم ${dateText(first.date, lang)} إلى ${last.label}`, `Net worth from ${first.label} on ${dateText(first.date, lang)} to ${last.label}`])}>
          <defs><linearGradient id="nw" x1="0" y1="0" x2="0" y2="1"><stop stopColor={line} stopOpacity=".5" /><stop offset="1" stopColor={line} stopOpacity="0" /></linearGradient></defs>
          {(hi === lo ? [hi] : [hi, (hi + lo) / 2, lo]).map((v, i) => <g key={i}><path d={`M0 ${Y(v)}H${w}`} stroke="var(--border)" /><text x="2" y={Y(v) + (i === 2 ? 16 : -5)} fontSize="13" fill="var(--text-muted)">{short(v)}</text></g>)}
          {gaps.map(([p, q]) => <path key={q.date} d={path([p, q])} stroke={line} strokeWidth="3" strokeDasharray="3 6" fill="none" />)}
          {runs.filter(r => r.length > 1).map(r => <g key={r[0]!.date}><path d={`${path(r)}L${X(r[r.length - 1]!)} ${H}L${X(r[0]!)} ${H}Z`} fill="url(#nw)" /><path d={path(r)} stroke={line} strokeWidth="3" fill="none" strokeLinejoin="round" strokeLinecap="round" /></g>)}
          {on ? <path d={`M${X(on)} 0V${H}`} stroke="var(--border-strong)" /> : null}
          <circle cx={X(last)} cy={Y(last.value)} r="5" fill={line} />
        </svg>
        {on ? <div className="tip" dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ left: Math.max(0, Math.min(w - 190, X(on) - 95)) }}>{dateText(on.date, lang)}: {on.label}</div> : null}
      </div>
      <div className="mon"><span>{dateText(first.date, lang)}</span>{s.length > 1 ? <span>{dateText(last.date, lang)}</span> : null}</div>
      {gaps.length ? <p className="s">{t(['المتقطع: أيام مفيش ليها سجل.', 'Dashed: days with no record.'])}</p> : null}
    </>
  );
}
