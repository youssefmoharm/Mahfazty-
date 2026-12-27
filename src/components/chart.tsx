'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { tr, dateText, shiftDay, type Lang, type Pair } from '@/lib/i18n';

export interface Point {
  date: string; value: number; label: string;
  /** A second line on the same scale. */
  also?: number; alsoLabel?: string;
  /** Days before this one have no price or record. Worked out from the dates when it is not given. */
  gap?: boolean;
}
const RANGES: [string, Pair, (today: string) => string][] = [
  ['1W', ['أسبوع', '1W'], t => shiftDay(t, -7)], ['1M', ['شهر', '1M'], t => shiftDay(t, -30)], ['3M', ['3 شهور', '3M'], t => shiftDay(t, -91)], ['6M', ['6 شهور', '6M'], t => shiftDay(t, -182)],
  ['YTD', ['السنة دي', 'YTD'], t => `${Number(t.slice(0, 4)) - 1}-12-31`], ['1Y', ['سنة', '1Y'], t => shiftDay(t, -365)], ['ALL', ['الكل', 'All'], () => ''],
];
const H = 200, day = (d: string) => Date.parse(d) / 864e5;

interface Props {
  points: Point[]; today: string; lang: Lang; hide: boolean;
  /** The landing page's monthly example, without filters. */
  plain?: boolean;
  /** Gains above a zero line and losses below it. */
  signed?: boolean;
  title?: Pair; gapNote?: Pair; names?: [Pair, Pair];
}
/** A value over time. Days without a record or a price are drawn as a dashed line, never filled in. */
export function Chart({ points, today, lang, hide, plain, signed, title = ['صافي الثروة', 'Net worth'], gapNote = ['المتقطع: أيام مفيش ليها سجل.', 'Dashed: days with no record.'], names }: Props) {
  const t = tr(lang), box = useRef<HTMLDivElement>(null), id = useId().replace(/\W/g, ''), [w, setW] = useState(600), [range, setRange] = useState('ALL'), [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(e!.contentRect.width)); o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  const from = RANGES.find(r => r[0] === range)![2](today), inside = points.filter(p => p.date >= from), s = inside.length ? inside : points.slice(-1), first = s[0]!, last = s[s.length - 1]!;
  const values = s.flatMap(p => (p.also === undefined ? [p.value] : [p.value, p.also])), lo = Math.min(...values, ...(signed ? [0] : [])), hi = Math.max(...values, ...(signed ? [0] : [])), pad = (hi - lo || Math.abs(hi) || 1) * 0.12, a = lo - pad, b = hi + pad, span = day(last.date) - day(first.date) || 1;
  const X = (p: Point) => s.length === 1 ? w - 7 : ((day(p.date) - day(first.date)) / span) * (w - 14) + 7, Y = (v: number) => H - 14 - ((v - a) / (b - a)) * (H - 34);
  const runs: Point[][] = [], gaps: [Point, Point][] = [];
  s.forEach((p, i) => { const was = s[i - 1]; if (!was || (!plain && (p.gap ?? day(p.date) - day(was.date) > 1))) { runs.push([]); if (was) gaps.push([was, p]); } runs[runs.length - 1]!.push(p); });
  const path = (r: Point[], of: (p: Point) => number = p => p.value) => r.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)} ${Y(of(p)).toFixed(1)}`).join('');
  const short = (v: number) => (hide ? '' : (v < 0 ? '−' : signed && v > 0 ? '+' : '') + (Math.abs(v) >= 1e6 ? `${(Math.abs(v) / 1e6).toFixed(2)}M` : Math.abs(v) < 100 && v % 1 ? Math.abs(v).toFixed(2) : Math.round(Math.abs(v)).toLocaleString('en-US')));
  const on = at === null ? null : s[at] ?? null, base = signed ? Y(0) : H, paints = signed ? [['var(--success)', `${id}u`], ['var(--danger)', `${id}d`]] as const : [['var(--chart-net-worth)', '']] as const;
  const move = (x: number) => { const r = box.current!.getBoundingClientRect(); let best = 0; s.forEach((p, i) => { if (Math.abs(X(p) - (x - r.left)) < Math.abs(X(s[best]!) - (x - r.left))) best = i; }); setAt(best); };
  const grid = hi === lo ? [hi] : signed ? [...new Set([hi, 0, lo])] : [hi, (hi + lo) / 2, lo];
  return (
    <>
      {plain ? null : <div className="ranges" role="group" aria-label={t(['الفترة', 'Period'])}>{RANGES.map(([k, n]) => <button key={k} type="button" aria-pressed={range === k} onClick={() => { setRange(k); setAt(null); }}>{t(n)}</button>)}</div>}
      <div ref={box} className="plot" style={{ height: H }} onPointerMove={e => move(e.clientX)} onPointerDown={e => move(e.clientX)} onPointerLeave={() => setAt(null)}>
        <svg role="img" aria-label={hide ? t([`رسم ${title[0]}، والمبالغ مخفية`, `${title[1]} chart, amounts hidden`]) : t([`${title[0]} من ${first.label} يوم ${dateText(first.date, lang)} إلى ${last.label}`, `${title[1]} from ${first.label} on ${dateText(first.date, lang)} to ${last.label}`])}>
          <defs><linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--chart-net-worth)" stopOpacity=".5" /><stop offset="1" stopColor="var(--chart-net-worth)" stopOpacity="0" /></linearGradient>
            <clipPath id={`${id}u`}><rect width={w} height={Math.max(0, base)} /></clipPath><clipPath id={`${id}d`}><rect y={base} width={w} height={Math.max(0, H - base)} /></clipPath></defs>
          {grid.map((v, i) => <g key={i}><path d={`M0 ${Y(v)}H${w}`} stroke={signed && !v ? 'var(--border-strong)' : 'var(--border)'} /><text x="2" y={Y(v) + (i === 2 || (signed && v < 0) ? 16 : -5)} fontSize="13" fill="var(--text-muted)">{signed && !v ? (hide ? '' : '0') : short(v)}</text></g>)}
          {names ? s.length > 1 && [...runs.filter(r => r.length > 1).map(r => [r, ''] as const), ...gaps.map(g => [g, '3 6'] as const)].map(([r, dash]) => <path key={`o${r[r.length - 1]!.date}`} d={path([...r], p => p.also!)} stroke="var(--text-muted)" strokeWidth="1.5" strokeDasharray={dash} fill="none" />) : null}
          {paints.map(([line, clip]) => <g key={line} clipPath={clip ? `url(#${clip})` : undefined}>
            {gaps.map(([p, q]) => <path key={q.date} d={path([p, q])} stroke={line} strokeWidth="3" strokeDasharray="3 6" fill="none" />)}
            {runs.filter(r => r.length > 1).map(r => <g key={r[0]!.date}>{names ? null : <path d={`${path(r)}L${X(r[r.length - 1]!)} ${base}L${X(r[0]!)} ${base}Z`} fill={signed ? line : `url(#${id}g)`} fillOpacity={signed ? 0.16 : 1} />}<path d={path(r)} stroke={line} strokeWidth="3" fill="none" strokeLinejoin="round" strokeLinecap="round" /></g>)}
          </g>)}
          {on ? <path d={`M${X(on)} 0V${H}`} stroke="var(--border-strong)" /> : null}
          {[...(on && on !== last ? [on] : []), last].map(p => <circle key={p.date} cx={X(p)} cy={Y(p.value)} r="5" fill={signed ? (p.value < 0 ? 'var(--danger)' : 'var(--success)') : 'var(--chart-net-worth)'} />)}
        </svg>
        {on ? <div className="tip" dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ left: Math.max(0, Math.min(w - 210, X(on) - 105)) }}>{dateText(on.date, lang)}{names ? <><br />{t(names[0])}: {on.label}<br />{t(names[1])}: {on.alsoLabel}</> : <>: {on.label}</>}</div> : null}
      </div>
      <div className="mon"><bdi>{dateText(first.date, lang)}</bdi>{s.length > 1 ? <bdi>{dateText(last.date, lang)}</bdi> : null}</div>
      {names ? <div className="key s"><span style={{ '--c': 'var(--chart-net-worth)' } as React.CSSProperties}>{t(names[0])}</span><span style={{ '--c': 'var(--text-muted)' } as React.CSSProperties}>{t(names[1])}</span></div> : null}
      {gaps.length ? <p className="s">{t(gapNote)}</p> : null}
    </>
  );
}
