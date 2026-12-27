import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import bidiFactory from 'bidi-js';
import PDFDocument from 'pdfkit';
import type { Lang } from '@/lib/i18n';

const bidi = bidiFactory(), file = (n: string) => readFile(join(process.cwd(), 'src/assets/report', n));
let files: Promise<Buffer[]> | undefined;
const LATIN = /[\u0020-\u024f\u2010-\u2044\u20ac\u2122\u2190-\u22ff]/, ARABIC = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/;

export interface Style { size?: number; bold?: boolean; color?: string; align?: 'start' | 'end' | 'center' }
/** An A4 page that reads from the right in Arabic and from the left in English. Distances count from the reading side. */
export async function openPdf(lang: Lang, title: string) {
  files ??= Promise.all(['cairo-400.ttf', 'cairo-700.ttf', 'figtree-400.ttf', 'figtree-700.ttf', 'logo-rtl.png', 'logo-ltr.png'].map(file));
  const [c4, c7, f4, f7, logoR, logoL] = await files.catch(e => { files = undefined; throw e; }), rtl = lang === 'ar';
  const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, info: { Title: title, Author: 'محفظتى' }, lang: lang === 'ar' ? 'ar-EG' : 'en', displayTitle: true });
  doc.registerFont('c4', c4!); doc.registerFont('c7', c7!); doc.registerFont('f4', f4!); doc.registerFont('f7', f7!);
  const parts: Buffer[] = []; doc.on('data', d => parts.push(d)); const done = new Promise<Buffer>((ok, no) => { doc.on('end', () => ok(Buffer.concat(parts))); doc.on('error', no); });
  const W = doc.page.width, H = doc.page.height, M = 46, inner = W - 2 * M, X = (x: number, w = 0) => (rtl ? W - M - x - w : M + x);

  /** Pieces of one line in the order they appear on the page, each with the font that has its letters. */
  function pieces(text: string, bold: boolean) {
    // A mark before each sign keeps it on the left of its number inside Arabic text.
    const s = [...text.normalize('NFC')].filter(c => LATIN.test(c) || ARABIC.test(c)).join('').replace(/[+−](?=\d)/g, '\u200e$&'), { levels } = bidi.getEmbeddingLevels(s, rtl ? 'rtl' : 'ltr'), runs: { text: string; level: number; font: string }[] = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\u200e') continue;
      const last = runs.at(-1), level = levels[i]!, arabic = ARABIC.test(s[i]!) || (s[i] === ' ' && level % 2 === 1 && last?.font.startsWith('c')), font = `${arabic ? 'c' : 'f'}${bold ? 7 : 4}`;
      if (last && last.level === level && last.font === font) last.text += s[i]; else runs.push({ text: s[i]!, level, font });
    }
    for (const r of runs) if (r.level % 2 && r.font.startsWith('f')) r.text = [...r.text].reverse().map(c => bidi.getMirroredCharacter(c) ?? c).join('');
    for (let l = Math.max(0, ...runs.map(r => r.level)); l > 0; l--) for (let i = 0; i < runs.length; i++) if (runs[i]!.level >= l) { let j = i; while (j < runs.length && runs[j]!.level >= l) j++; runs.splice(i, j - i, ...runs.slice(i, j).reverse()); i = j; }
    return runs;
  }
  const measure = (text: string, size: number, bold = false) => pieces(text, bold).reduce((w, r) => w + doc.font(r.font).fontSize(size).widthOfString(r.text, { features: [] }), 0);
  /** Draws one line with its baseline at y, inside a box that starts x from the reading side. */
  function line(text: string, x: number, y: number, w: number, { size = 10, bold = false, color = '#1A1F23', align = 'start' }: Style = {}) {
    let fit = text; while (fit.length > 1 && measure(fit, size, bold) > w) fit = `${fit.replace(/…$/, '').slice(0, -1)}…`;
    const width = measure(fit, size, bold), left = X(x, w), end = (align === 'end') !== rtl;
    let at = align === 'center' ? left + (w - width) / 2 : end ? left + w - width : left;
    for (const r of pieces(fit, bold)) { doc.font(r.font).fontSize(size).fillColor(color); doc.text(r.text, at, y, { lineBreak: false, baseline: 'alphabetic', features: [] }); at += doc.widthOfString(r.text, { features: [] }); }
  }
  /** Wraps a paragraph and returns the height it took. */
  function paragraph(text: string, x: number, y: number, w: number, style: Style = {}) {
    const size = style.size ?? 10, rows: string[] = [];
    for (const word of text.split(' ')) { const next = rows.length ? `${rows.at(-1)} ${word}` : word; if (rows.length && measure(next, size, style.bold) <= w) rows[rows.length - 1] = next; else rows.push(word); }
    rows.forEach((r, i) => line(r, x, y + i * size * 1.6, w, style)); return rows.length * size * 1.6;
  }
  return { doc, W, H, M, inner, X, rtl, line, paragraph, logo: rtl ? logoR! : logoL!, finish: () => { doc.end(); return done; } };
}
