import 'server-only';
import { formatter } from '@/lib/format';
import { CATEGORY, CURRENCY, TYPE, dateText, monthText, type Lang } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import { monthReport } from '@/lib/report';
import type { Category, Currency } from '@/lib/types';
import { openBook } from './book';
import { openPdf } from './pdf';

const C = { text: '#1A1F23', soft: '#55564F', line: '#E9DFD2', sunken: '#F5EDE3', primary: '#0F4636', accent: '#D4AF6B', good: '#177D49', bad: '#B5371C' };
const KIND: Record<Category, string> = { real_estate: '#1E5240', gold: '#B58C41', stocks: '#753B48', funds: '#B48A73', cash: '#495311', silver: '#858A86', savings: '#2E7D6B', lent: '#A87C2C', other: '#8C857A' };
const ROWS = 200;

/** The month as a branded PDF, or null when that month has no stored day to report. */
export async function reportPdf(month: string, lang: Lang): Promise<Buffer | null> {
  const { person, portfolio, snapshots, market, today } = await openBook(), r = monthReport(portfolio, snapshots, market, month, today);
  if (!r) return null;
  const base = person.profile.base, rate = base === 'EGP' ? '1' : r.end.prices[base], shown: Currency = rate ? base : 'EGP', f = formatter({ lang, base: shown, rate: rate ?? '1', hide: false }), { t } = f, day = (d: string) => dateText(d, lang), title = `${t(['التقرير الشهري', 'Monthly report'])} ${monthText(month, lang)}`;
  const { doc, H, M, inner, X, rtl, line, paragraph, logo, finish } = await openPdf(lang, title), tone = (x: D | null) => (!x || x.isZero() ? C.text : x.gt(0) ? C.good : C.bad);
  const rule = (y: number, color = C.line) => doc.moveTo(M, y).lineTo(M + inner, y).lineWidth(0.7).strokeColor(color).stroke(), box = (x: number, y: number, w: number, h: number, color: string, round = 0) => doc.roundedRect(X(x, w), y, w, h, round).fill(color);
  let y = 0;
  const room = (h: number) => { if (y + h > H - 62) { doc.addPage(); y = 58; } }, heading = (text: string, after = 60) => { room(26 + after); line(text, 0, y + 14, inner, { size: 13, bold: true, color: C.primary }); y += 26; };

  doc.image(logo, X(0, 118), 40, { width: 118 }); line(title, 130, 60, inner - 130, { size: 13, bold: true, color: C.primary, align: 'end' });
  y = 84; rule(y, C.accent); y += 28;
  line(t(['صافي ثروتك', 'Net worth']) + (r.ongoing ? ` ${t(['لحد', 'as of'])} ${day(r.end.date)}` : ` ${t(['يوم', 'on'])} ${day(r.end.date)}`), 0, y, inner, { color: C.soft }); y += 34;
  line(`${f.whole(r.end.totals.netWorth)} ${f.unit}`, 0, y, inner, { size: 28, bold: true }); y += 24;
  if (r.change && r.start) {
    const open = r.start.totals.netWorth, percent = open.gt(0) && r.change.abs().lt(open.times(10)) ? ` (${r.change.lt(0) ? '−' : '+'}${f.percent(r.change.div(open).times(100))})` : '';
    line(`${f.signed(r.change)}${percent} ${t(['من', 'since'])} ${day(r.start.date)}`, 0, y, inner, { size: 11, bold: true, color: tone(r.change) }); y += 14;
  } else { line(r.start ? t(['مفيش مقارنة، لأن فيه أصول مالهاش سعر.', 'No comparison: some assets have no price.']) : t(['مفيش يوم مسجل قبل كده نقارن بيه.', 'There is no earlier recorded day to compare with.']), 0, y, inner, { color: C.soft }); y += 14; }

  const stats: [string, string, string][] = [[t(['إجمالي أصولك', 'Total assets']), f.whole(r.end.totals.totalAssets), C.text], [t(['إجمالي التزاماتك', 'Total liabilities']), f.whole(r.end.totals.totalLiabilities.neg()), C.text],
    ...(r.added && r.rest ? [[t(['أضفته أو سحبته', 'Added or taken out']), f.signed(r.added), C.text], [t(['من السوق والأرباح', 'Market and income']), f.signed(r.rest), tone(r.rest)]] as [string, string, string][] : [])], w = (inner - 10 * (stats.length - 1)) / stats.length;
  y += 6; stats.forEach(([k, v, color], i) => { box(i * (w + 10), y, w, 54, C.sunken, 6); line(k, i * (w + 10) + 10, y + 20, w - 20, { size: 9, color: C.soft }); line(v, i * (w + 10) + 10, y + 41, w - 20, { size: 13, bold: true, color }); }); y += 76;

  if (r.days.length > 2) {
    heading(t(['صافي ثروتك في الشهر', 'Net worth during the month']), 120);
    const list = r.days.map(d => d.netWorth.div(rate ?? 1).toNumber()), low = Math.min(...list), high = Math.max(...list), span = high - low || 1, from = Date.parse(r.days[0]!.date), to = Date.parse(r.days.at(-1)!.date), h = 84;
    // Time runs from left to right in both languages, as on the screens.
    const px = (d: string) => M + ((Date.parse(d) - from) / (to - from || 1)) * inner, py = (v: number) => y + 6 + h - ((v - low) / span) * h;
    [0, 0.5, 1].forEach(k => rule(y + 6 + h * k)); r.days.forEach((d, i) => (i ? doc.lineTo(px(d.date), py(list[i]!)) : doc.moveTo(px(d.date), py(list[i]!)))); doc.lineWidth(1.8).lineJoin('round').strokeColor('#A87C2C').stroke();
    y += h + 22; const left = { size: 8.5, color: C.soft }; line(`${day(r.days[0]!.date)}: ${f.whole(r.days[0]!.netWorth)}`, rtl ? inner / 2 : 0, y, inner / 2, { ...left, align: rtl ? 'end' : 'start' });
    line(`${day(r.days.at(-1)!.date)}: ${f.whole(r.days.at(-1)!.netWorth)}`, rtl ? 0 : inner / 2, y, inner / 2, { ...left, align: rtl ? 'start' : 'end' }); y += 24;
  }

  const kinds = [...r.end.totals.byCategory].filter(([, v]) => v.gt(0)).sort((a, b) => b[1].cmp(a[1]));
  if (kinds.length) {
    heading(t(['توزيع أصولك', 'What you own']), 70); let x = 0;
    for (const [k, v] of kinds) { const part = v.div(r.end.totals.totalAssets).times(inner).toNumber(); box(x, y, Math.max(part - 1.5, 0.5), 10, KIND[k]); x += part; } y += 26;
    kinds.forEach(([k, v], i) => { const col = i % 2, cx = col * (inner / 2 + 8), cw = inner / 2 - 8; if (!col) room(18); box(cx, y - 7, 8, 8, KIND[k], 2); line(t(CATEGORY[k]), cx + 14, y, cw - 150, { size: 10 }); line(f.percent(v.div(r.end.totals.totalAssets).times(100), 0), cx + cw - 135, y, 40, { bold: true, align: 'end' }); line(f.whole(v), cx + cw - 90, y, 90, { align: 'end' }); if (col || i === kinds.length - 1) y += 18; }); y += 14;
  }

  const cols = (list: [string, number, 'start' | 'end'][]) => { let x = 0; return list.map(([k, part, align]) => { const c = { k, x, w: part * inner - 8, align }; x += part * inner; return c; }); };
  function table(name: string, head: ReturnType<typeof cols>, rows: { text: string; color?: string; bold?: boolean }[][]) {
    const top = () => { box(0, y, inner, 20, C.sunken, 4); head.forEach(c => line(c.k, c.x + 6, y + 13.5, c.w - 4, { size: 8.5, color: C.soft, align: c.align })); y += 20; };
    heading(name); top(); for (const row of rows) { if (y + 21 > H - 62) { doc.addPage(); y = 58; top(); } row.forEach((c, i) => line(c.text, head[i]!.x + 6, y + 14, head[i]!.w - 4, { size: 9.5, color: c.color, bold: c.bold, align: head[i]!.align })); y += 21; rule(y); } y += 18;
  }
  const cell = (x: D | null) => (x ? f.whole(x) : '—'), diff = (a: D | null, b: D | null, sign = 1) => { const d = a && b ? b.minus(a) : null; return { text: d ? (d.isZero() ? '0' : f.signed(d.times(sign))) : '—', color: tone(d ? d.times(sign) : null) }; };
  const first = r.start ? day(r.start.date) : t(['البداية', 'Start']), columns = (k: string) => cols([[k, 0.4, 'start'], [first, 0.2, 'end'], [day(r.end.date), 0.2, 'end'], [t(['الفرق', 'Difference']), 0.2, 'end']]);
  if (r.lines.length) { table(t(['أصولك', 'Your assets']), columns(t(['الأصل', 'Asset'])), r.lines.map(l => [{ text: l.asset.name }, { text: cell(l.start) }, { text: cell(l.end), bold: true }, diff(l.start, l.end)])); }
  if (r.debts.length) table(t(['التزاماتك', 'What you owe']), columns(t(['الالتزام', 'Liability'])), r.debts.map(d => { const x = diff(d.start, d.end); return [{ text: d.name }, { text: cell(d.start) }, { text: cell(d.end), bold: true }, { text: x.text, color: d.start && d.end ? tone(d.start.minus(d.end)) : C.text }]; }));
  if (r.transactions.length) {
    const named = (id: string | null) => portfolio.assets.find(a => a.id === id)?.name ?? portfolio.liabilities.find(l => l.id === id)?.name;
    table(t(['معاملات الشهر', 'Transactions this month']), cols([[t(['التاريخ', 'Date']), 0.2, 'start'], [t(['النوع', 'Type']), 0.2, 'start'], [t(['على', 'On']), 0.38, 'start'], [t(['المبلغ', 'Amount']), 0.22, 'end']]), r.transactions.slice(0, ROWS).map(x => [{ text: day(x.date) }, { text: t(TYPE[x.type]) }, { text: named(x.assetId ?? x.liabilityId) ?? '' }, { text: x.amount ? `${f.own(x.amount)} ${t(CURRENCY[x.currency])}` : x.cost ? `${f.own(x.cost)} ${t(CURRENCY.EGP)}` : '—' }]));
    if (r.transactions.length > ROWS) { line(t([`و${r.transactions.length - ROWS} معاملة تانية موجودة في محفظتى.`, `${r.transactions.length - ROWS} more are in the app.`]), 0, y, inner, { size: 9, color: C.soft }); y += 20; }
  }
  const notes = [
    r.end.totals.missing.length ? t([`مش محسوب في الإجمالي لأن مالوش سعر: ${r.end.totals.missing.map(m => m.name).join('، ')}.`, `Left out of the total because there is no price: ${r.end.totals.missing.map(m => m.name).join(', ')}.`]) : '',
    shown !== 'EGP' ? t([`كل المبالغ محوّلة بسعر يوم ${day(r.end.date)}: ${f.price(rate!)} جنيه.`, `All amounts are converted at the rate of ${day(r.end.date)}: ${f.price(rate!)} pounds.`]) : '',
    t(['الفرق في قيمة الأصل بيشمل اللي اشتريته أو بعته منه في الفترة. العقارات والأصول اللي سعرها بإيدك محسوبة على آخر تقييم كتبته.', 'An asset’s difference includes what you bought or sold of it. Property and assets you price yourself use the last value you entered.']),
    t(['الدهب والفضة بالسعر العالمي متحوّل للجنيه، والمحلات ممكن تختلف. التقرير معلومات عن سجلاتك، مش نصيحة استثمار.', 'Gold and silver use world prices in pounds; shops may differ. This report describes your records and is not investment advice.']),
  ].filter(Boolean);
  room(80); y += 4; for (const n of notes) y += paragraph(n, 0, y, inner, { size: 8.5, color: C.soft }) + 3;

  const pages = doc.bufferedPageRange().count;
  for (let i = 0; i < pages; i++) { doc.switchToPage(i); rule(H - 44); line(`${t(['محفظتى', 'محفظتى'])}`, 0, H - 28, 120, { size: 8.5, color: C.soft }); line(t([`صفحة ${i + 1} من ${pages}`, `Page ${i + 1} of ${pages}`]), inner - 120, H - 28, 120, { size: 8.5, color: C.soft, align: 'end' }); }
  return finish();
}
