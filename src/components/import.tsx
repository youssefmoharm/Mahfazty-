'use client';
import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { importAssets } from '@/app/actions/import';
import type { Values } from '@/lib/entry';
import { digits, formatter, readNumber, type View } from '@/lib/format';
import { CATEGORY, dateText, tr } from '@/lib/i18n';
import { BIGGEST, FIELDS, FIELD_KEYS, MOST, alreadyThere, decode, prepareRow, readCsv, readTable, rowKey, template, valuesFrom, type Columns, type Field, type Sheet, type Table } from '@/lib/import';
import { D } from '@/lib/ledger';
import { CATEGORIES, type Asset, type Category, type Market } from '@/lib/types';
import { Num } from './ui';

/** Reads the file here in the browser. The Excel reader is only fetched when a file needs it. */
async function sheetsOf(file: File): Promise<{ name: string; data: Table }[]> {
  if (!/\.xlsx$/i.test(file.name)) return [{ name: '', data: readCsv(decode(new Uint8Array(await file.arrayBuffer()))) }];
  const { default: read } = await import('read-excel-file/universal-single-thread');
  return (await read(await file.arrayBuffer())).map(s => ({ name: s.sheet, data: s.data as Table }));
}
const shown = (x: string) => { const n = readNumber(x); return n ? digits(n, 6, true) : x; };
const FIX: Partial<Record<string, Field>> = { quantity: 'quantity', cost: 'cost', price: 'price', making: 'making', name: 'name', acquiredOn: 'date', own: 'own' };

export function ImportFile({ assets, counts, market, view, today }: { assets: Asset[]; counts: Record<string, string>; market: Market; view: View; today: string }) {
  const t = tr(view.lang), f = formatter({ ...view, hide: false }), router = useRouter(), [pending, start] = useTransition(), [error, setError] = useState(''), [done, setDone] = useState(0);
  const [file, setFile] = useState<{ id: string; name: string; sheets: { name: string; sheet: Sheet; ids: { asset: string; tx: string }[] }[] } | null>(null), [at, setAt] = useState(0);
  const [columns, setColumns] = useState<Columns>({}), [usual, setUsual] = useState<Category>('stocks'), [fixes, setFixes] = useState<Record<number, Values>>({}), [picked, setPicked] = useState<Record<number, boolean>>({});
  const current = file?.sheets[at];

  const show = (s: { sheet: Sheet } | undefined, i: number) => { setAt(i); setColumns(s?.sheet.columns ?? {}); setFixes({}); setPicked({}); };
  async function open(x: File | undefined) {
    setError(''); setDone(0); setFile(null); if (!x) return;
    if (x.size > BIGGEST) return setError(t(['الملف أكبر من 5 ميجا.', 'The file is larger than 5 MB.']));
    if (!/\.(xlsx|csv|tsv|txt)$/i.test(x.name)) return setError(t(['الملف لازم يكون xlsx أو CSV. لو عندك xls قديم، افتحه في Excel واحفظه xlsx.', 'The file has to be xlsx or CSV. If yours is an old xls, open it in Excel and save it as xlsx.']));
    try {
      const sheets = (await sheetsOf(x)).flatMap(s => { const sheet = readTable(s.data); return sheet ? [{ name: s.name, sheet, ids: sheet.rows.map(() => ({ asset: crypto.randomUUID(), tx: crypto.randomUUID() })) }] : []; });
      if (!sheets.length) return setError(t(['مالقيناش جدول في الملف. أول سطر لازم يكون عناوين الأعمدة.', 'There is no table in this file. The first row has to be the column headings.']));
      const best = sheets.reduce((m, s, i) => (Object.keys(s.sheet.columns).length > Object.keys(sheets[m]!.sheet.columns).length ? i : m), 0);
      setFile({ id: crypto.randomUUID(), name: x.name, sheets }); show(sheets[best], best);
    } catch { setError(t(['ماقدرناش نقرا الملف. اتأكد إنه xlsx أو CSV سليم ومن غير كلمة سر.', 'We could not read this file. Check that it is a sound xlsx or CSV without a password.'])); }
  }
  const rows = useMemo(() => {
    if (!current) return [];
    const seen = new Set<string>();
    return current.sheet.rows.slice(0, MOST).map((row, i) => {
      const v = { ...valuesFrom(row, columns, usual), ...fixes[i] }, p = prepareRow(v, current.ids[i]!, { market, today, lang: view.lang }), key = rowKey(v), twin = seen.has(key); seen.add(key);
      const there = alreadyThere(v, { assets, liabilities: [], transactions: [] }, id => new D(counts[id] ?? 0)), bad = Object.keys(p.errors).length > 0;
      return { i, v, p, bad, twin, there, on: !bad && (picked[i] ?? !(twin || there)) };
    });
  }, [current, columns, usual, fixes, picked, assets, counts, market, today, view.lang]);
  const chosen = rows.filter(r => r.on), bad = rows.filter(r => r.bad).length, total = chosen.reduce((s, r) => s.plus(r.p.after?.totalAssets ?? 0), new D(0));
  const save = () => start(async () => {
    setError('');
    try { const r = await importAssets(file!.id, chosen.map(x => ({ values: x.v, ...current!.ids[x.i]! }))); if (r.ok) { setDone(chosen.length); setFile(null); router.refresh(); } else setError(Object.values(r.errors)[0] ?? ''); } catch { setError(t(['ماوصلناش للموقع. حدّث الصفحة وجرّب تاني.', 'We could not reach the app. Reload the page and try again.'])); }
  });
  function example() { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([template(view.lang)], { type: 'text/csv;charset=utf-8' })); a.href = url; a.download = 'mahfazty-example.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }

  return <>
    {done ? <div className="note mb" role="status"><span>{t([`اتضافت لمحفظتك: ${done}. لو في حاجة غلط، تقدر تلغي الاستيراد من تحت.`, `Added to your portfolio: ${done}. If something is wrong, you can undo the import below.`])}</span></div> : null}
    <section className="card"><h2>{t(['الملف', 'The file'])}</h2>
      <p className="s">{t(['سطر لكل أصل، وأول سطر عناوين الأعمدة. الملف بيتقري على جهازك، واللي بيتبعت بس هو الأصول اللي هتختارها.', 'One row for each asset, with the column headings first. The file is read on your device, and only the assets you choose are sent.'])}</p>
      <div className="act"><label className="btn p file">{file ? t(['اختار ملف تاني', 'Choose another file']) : t(['اختار الملف', 'Choose the file'])}<input type="file" accept=".xlsx,.csv,.tsv,.txt" onChange={e => { void open(e.target.files?.[0]); e.target.value = ''; }} /></label><button type="button" className="btn" onClick={example}>{t(['نزّل ملف مثال', 'Download an example'])}</button></div>
      {!current && error ? <p className="err" role="alert">{error}</p> : null}
      {file && current ? <><p className="s" dir="auto" style={{ marginTop: 12 }}>{file.name}</p>
        {file.sheets.length > 1 ? <div className="f"><label htmlFor="i-sheet">{t(['الصفحة', 'Sheet'])}</label><select id="i-sheet" value={at} onChange={e => show(file.sheets[+e.target.value], +e.target.value)}>{file.sheets.map((s, i) => <option key={i} value={i}>{s.name}</option>)}</select></div> : null}
        <details open={columns.name === undefined || (columns.quantity === undefined && columns.value === undefined)}><summary>{t(['الأعمدة', 'Columns'])}</summary><div className="fields two" style={{ marginTop: 12 }}>
          {FIELD_KEYS.map(k => <div className="f" key={k}><label htmlFor={`i-${k}`}>{t(FIELDS[k][0])}</label><select id={`i-${k}`} value={columns[k] ?? ''} onChange={e => { setColumns({ ...columns, [k]: e.target.value === '' ? undefined : +e.target.value }); setFixes({}); }}><option value="">{t(['مش موجود', 'Not in the file'])}</option>{current.sheet.head.map((h, i) => <option key={i} value={i}>{h || `${t(['عمود', 'Column'])} ${i + 1}`}</option>)}</select></div>)}
          <div className="f"><label htmlFor="i-usual">{t(['لو النوع مش مكتوب، يبقى', 'When there is no type, use'])}</label><select id="i-usual" value={usual} onChange={e => setUsual(e.target.value as Category)}>{CATEGORIES.filter(c => c !== 'savings' && c !== 'lent').map(c => <option key={c} value={c}>{t(CATEGORY[c])}</option>)}</select></div></div></details></> : null}
    </section>
    {file && current ? <section className="card" style={{ marginTop: 20 }}><h2>{t(['راجع قبل الحفظ', 'Check before saving'])}</h2>
      <p className="s">{t([`${rows.length} سطر. `, `${rows.length} rows. `])}{bad ? t([`ناقصهم بيانات: ${bad}. `, `Missing something: ${bad}. `]) : ''}{current.sheet.rows.length > MOST ? t([`الملف فيه أكتر من ${MOST} سطر، فأول ${MOST} بس اللي ظاهرين.`, `The file has more than ${MOST} rows, so only the first ${MOST} are shown.`]) : ''}</p>
      <ul className="rows">{rows.map(r => <li key={r.i} data-bad={r.bad || undefined}>
        <label className="agree"><input type="checkbox" checked={r.on} disabled={r.bad} onChange={e => setPicked({ ...picked, [r.i]: e.target.checked })} /><span><b dir="auto">{r.p.asset?.name || r.v.name || t(['من غير اسم', 'No name'])}</b><span className="s">{r.v.category ? t(CATEGORY[r.v.category as Category]) : t(['نوع مش معروف', 'Unknown type'])}{r.v.quantity ? <> · <Num>{shown(r.v.quantity)}</Num></> : null}{r.v.cost ? <> · {t(['دفعت', 'paid'])} <Num>{shown(r.v.cost)}</Num></> : null}{r.v.acquiredOn ? <> · {r.p.asset ? dateText(r.v.acquiredOn, view.lang) : r.v.acquiredOn}</> : null}</span></span></label>
        {r.p.after ? <span className="n v">{f.whole(r.p.after.totalAssets)}</span> : null}
        {!r.bad && (r.twin || r.there) ? <p className="s dup">{r.there ? t(['شكله موجود عندك قبل كده، فسبناه من غير علامة.', 'You seem to have this already, so it is not ticked.']) : t(['مكرر جوه الملف، فسبناه من غير علامة.', 'It is repeated in the file, so it is not ticked.'])}</p> : null}
        {r.bad || fixes[r.i] ? <div className="fix">{[...new Set([...Object.keys(r.p.errors), ...Object.keys(fixes[r.i] ?? {})])].map(k => { const n = FIX[k], bad = r.p.errors[k]; return n ? <div className="f" key={k}><label htmlFor={`r${r.i}-${k}`}>{t(FIELDS[n][0])}</label><input id={`r${r.i}-${k}`} type={k === 'acquiredOn' ? 'date' : 'text'} max={k === 'acquiredOn' ? today : undefined} inputMode={k === 'name' || k === 'acquiredOn' ? undefined : 'decimal'} maxLength={60} value={r.v[k] ?? ''} aria-invalid={bad ? true : undefined} onChange={e => setFixes({ ...fixes, [r.i]: { ...fixes[r.i], [k]: e.target.value } })} />{bad ? <span className="err">{bad}</span> : null}</div> : <p className="err" key={k}>{bad}</p>; })}</div> : null}
      </li>)}</ul>
      <dl className="sum"><dt>{t(['هيتضاف', 'To add'])}</dt><dd><Num>{chosen.length}</Num></dd><dt>{t(['قيمتهم دلوقتي', 'Worth now'])}</dt><dd><Num>{f.whole(total)}</Num> {f.unit}</dd></dl>
      <p className="s">{t(['الدهب والفضة والعملات بتتحسب بسعر السوق. الأسهم والصناديق بالسعر اللي في الملف.', 'Gold, silver and currencies use the market price. Stocks and funds use the price in the file.'])}</p>
      {error ? <p className="err" role="alert">{error}</p> : null}
      <div className="act"><button type="button" className="btn p" disabled={pending || !chosen.length} onClick={save}>{pending ? t(['بيتحفظ…', 'Saving…']) : t([`ضيف لمحفظتي (${chosen.length})`, `Add to my portfolio (${chosen.length})`])}</button><button type="button" className="btn" disabled={pending} onClick={() => setFile(null)}>{t(['الغي', 'Cancel'])}</button></div></section> : null}</>;
}
