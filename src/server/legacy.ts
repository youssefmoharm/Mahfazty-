import 'server-only';
import { CATEGORY, CURRENCY, dateText, type Lang } from '@/lib/i18n';
import { formatter } from '@/lib/format';
import { CATEGORIES } from '@/lib/types';
import { openBook } from './book';
import { asPerson } from './db';
import { openPdf } from './pdf';

export interface Legacy { people: string; notes: string; /** Where the papers of each asset or debt are, by its id. */ papers: Record<string, string>; updatedAt: string | null }
export const loadLegacy = (userId: string) => asPerson(userId, async q => {
  const r = (await q('select people, notes, papers, updated_at from app.legacy where user_id = $1', [userId])).rows[0];
  return { people: r?.people ?? '', notes: r?.notes ?? '', papers: r?.papers ?? {}, updatedAt: r ? r.updated_at.toISOString() : null } as Legacy;
});

const C = { text: '#1A1F23', soft: '#55564F', line: '#E9DFD2', sunken: '#F5EDE3', primary: '#0F4636', accent: '#D4AF6B' };
/** What the person owns, what they owe and where the papers are, for someone they trust. Made when they ask for it, and not kept or sent. */
export async function legacyPdf(lang: Lang, amounts: boolean): Promise<Buffer> {
  const { person, totals, portfolio, today } = await openBook(), { people, notes, papers } = await loadLegacy(person.id), f = formatter({ lang, base: 'EGP', rate: '1', hide: false }), { t } = f, title = t(['ملف لأهلي', 'A file for my family']);
  const { doc, H, M, inner, X, line, paragraph, logo, finish } = await openPdf(lang, title), rule = (y: number, color = C.line) => doc.moveTo(M, y).lineTo(M + inner, y).lineWidth(0.7).strokeColor(color).stroke();
  let y = 0; const room = (h: number) => { if (y + h > H - 62) { doc.addPage(); y = 58; } }, heading = (s: string) => { room(80); y += 10; line(s, 0, y + 14, inner, { size: 13, bold: true, color: C.primary }); y += 32; };
  /** Long text goes one line at a time, so it can run over to the next page. */
  const write = (s: string, x = 0, size = 10, color = C.text) => { for (const part of s.split(/\r?\n/)) { if (!part.trim()) { y += 6; continue; } room(size * 1.6 * Math.min(12, Math.ceil(part.length / 45) + 1)); y += paragraph(part, x, y, inner - x, { size, color }); } };

  doc.image(logo, X(0, 118), 40, { width: 118 }); line(title, 130, 60, inner - 130, { size: 13, bold: true, color: C.primary, align: 'end' }); y = 84; rule(y, C.accent); y += 28;
  line(person.profile.name, 0, y, inner, { size: 20, bold: true }); y += 20; line(t([`كل اللي هنا زي ما هو متسجل في محفظتى يوم ${dateText(today, lang)}.`, `Everything here is as recorded in Mahfazty on ${dateText(today, lang)}.`]), 0, y, inner, { color: C.soft }); y += 18;
  write(t(['الملف ده للمعلومة. مش وصية، ومش بيثبت ملكية، ومش بيحدد مين ياخد إيه. دي أمور يحددها القانون والمحامي.', 'This file is for information. It is not a will, it does not prove ownership, and it does not say who receives what. The law and a lawyer settle that.']), 0, 9, C.soft); y += 6;
  if (people) { heading(t(['كلموا مين', 'Who to contact'])); write(people); }

  const block = (id: string, name: string, detail: string, value: string) => {
    const where = papers[id] ?? ''; room(46 + (where ? 16 : 0)); line(name, 0, y + 10, inner - (value ? 150 : 0), { size: 11, bold: true }); if (value) line(value, inner - 150, y + 10, 150, { size: 11, bold: true, align: 'end' }); y += 26;
    if (detail) { line(detail, 0, y, inner, { size: 9.5, color: C.soft }); y += 16; }
    if (where) write(`${t(['الورق فين:', 'Papers:'])} ${where}`, 0, 9.5); y += 2; rule(y); y += 10;
  };
  const held = totals.holdings;
  if (held.length) heading(t(['اللي بملكه', 'What I own']));
  for (const c of CATEGORIES) for (const h of held.filter(x => x.asset.category === c)) {
    const a = h.asset, own = a.unit === 'own', count = own ? (h.position.quantity.eq(1) ? '' : t([`نصيبي ${f.quantity(a, h.position.quantity)}`, `my share: ${f.quantity(a, h.position.quantity)}`])) : a.unit === 'money' ? (amounts ? `${f.quantity(a, h.position.quantity)} ${t(CURRENCY[a.currency])}` : t(CURRENCY[a.currency])) : amounts ? `${f.quantity(a, h.position.quantity)} ${t(a.unit === 'gram' ? ['جرام', 'grams'] : a.unit === 'share' ? ['سهم', 'shares'] : ['وثيقة', 'units'])}` : '';
    block(a.id, a.name, [t(CATEGORY[c]), count, a.location ?? ''].filter(Boolean).join(t(['، ', ', '])), amounts ? (h.value ? `${f.whole(h.value)} ${f.unit}` : t(['من غير سعر', 'no price'])) : '');
  }
  const debts = portfolio.liabilities.filter(l => totals.ledger.debts.get(l.id)?.balance.gt(0));
  if (debts.length) heading(t(['اللي عليّ', 'What I owe']));
  for (const d of debts) block(d.id, d.name, '', amounts ? `${f.own(totals.ledger.debts.get(d.id)!.balance)} ${t(CURRENCY[d.currency])}` : '');
  if (amounts && (held.length || debts.length)) { room(30); line(t(['الصافي، تقدير', 'Net, estimated']), 0, y + 8, inner - 150, { size: 11, bold: true }); line(`${f.whole(totals.netWorth)} ${f.unit}`, inner - 150, y + 8, 150, { size: 11, bold: true, align: 'end' }); y += 26; }
  if (notes) { heading(t(['ملاحظات', 'Notes'])); write(notes); }
  const pages = doc.bufferedPageRange().count;
  for (let i = 0; i < pages; i++) { doc.switchToPage(i); rule(H - 44); line('محفظتى', 0, H - 28, 120, { size: 8.5, color: C.soft }); line(t([`صفحة ${i + 1} من ${pages}`, `Page ${i + 1} of ${pages}`]), inner - 120, H - 28, 120, { size: 8.5, color: C.soft, align: 'end' }); }
  return finish();
}
