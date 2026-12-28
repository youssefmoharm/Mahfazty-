// Reads a table of holdings out of a CSV or Excel file. Everything here runs in the browser, so the file itself is never sent.
import { D } from './ledger';
import { readNumber } from './format';
import { formsOf, tr, type Pair } from './i18n';
import { prepareAsset, type Context, type Prepared, type Values } from './entry';
import { CATEGORIES, CURRENCIES, type Category, type Portfolio } from './types';

export type Cell = string | number | boolean | Date | null | undefined;
export type Table = Cell[][];
export const MOST = 300, BIGGEST = 5_000_000;

/** What a file can say about each asset, with the headings it is known by. The first pair is what the template uses. */
export const FIELDS = {
  type: [['النوع', 'Type'], 'الصنف|نوع الاصل|التصنيف|category|asset type|asset class|class|kind'],
  name: [['الاسم', 'Name'], 'اسم السهم|اسم الاصل|السهم|الصندوق|اسم الصندوق|الاصل|الحساب|البنك|الشركه|asset|stock|company|fund|security|instrument|account|symbol|ticker|الرمز|description|الوصف'],
  quantity: [['الكمية', 'Quantity'], 'العدد|عدد الاسهم|عدد الوثائق|الوزن|الوزن بالجرام|الجرامات|جرام|qty|shares|units|no of shares|number of shares|weight|grams|weight in grams|holdings|balance|الرصيد|المبلغ|amount'],
  purity: [['العيار', 'Karat'], 'عيار|النقاء|purity|fineness|karats|carat'],
  form: [['الشكل', 'Form'], 'شكل|form|shape|نوع العقار|property type'],
  currency: [['العملة', 'Currency'], 'عمله|ccy|curr'],
  cost: [['دفعت كام', 'Total paid'], 'التكلفه|اجمالي التكلفه|تكلفه الشراء|المدفوع|قيمه الشراء|سعر الشراء الاجمالي|cost|total cost|cost basis|paid|purchase value|invested|book value'],
  unitCost: [['سعر الشراء للواحد', 'Price paid each'], 'سعر الشراء|متوسط السعر|متوسط الشراء|متوسط سعر الشراء|متوسط التكلفه|average price|avg price|average cost|avg cost|purchase price|buy price|unit cost'],
  price: [['السعر دلوقتي', 'Price now'], 'السعر الحالي|سعر السوق|السعر|اخر سعر|سعر الاغلاق|price|current price|market price|last price|close|closing price'],
  value: [['القيمة دلوقتي', 'Value now'], 'القيمه الحاليه|القيمه السوقيه|القيمه|value|market value|current value|total value'],
  making: [['المصنعية', 'Making charge'], 'مصنعيه|making|workmanship'],
  date: [['تاريخ الشرا', 'Bought on'], 'تاريخ الشراء|التاريخ|تاريخ|date|purchase date|buy date|bought|acquired|acquired on|date acquired'],
  own: [['نصيبك %', 'Your share %'], 'النصيب|نسبه الملكيه|ownership|share|ownership %'],
  location: [['المكان', 'Location'], 'العنوان|الموقع|address|city|المدينه'],
} as const satisfies Record<string, readonly [Pair, string]>;
export type Field = keyof typeof FIELDS;
export const FIELD_KEYS = Object.keys(FIELDS) as Field[];
export type Columns = Partial<Record<Field, number>>;

/** Spelling differences that do not change a word: hamzas, ta marbuta, marks, case and punctuation. */
export const plainWord = (x: unknown) => String(x ?? '').normalize('NFKC').toLowerCase().replace(/[\u064b-\u0652\u0640\u200e\u200f\ufeff]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}\p{Sc}%]+/gu, ' ').trim();
const HEAD = new Map<string, Field>();
for (const k of FIELD_KEYS) for (const w of [...FIELDS[k][0], ...FIELDS[k][1].split('|')]) if (!HEAD.has(plainWord(w))) HEAD.set(plainWord(w), k);

/** Splits a CSV by its own separator, with quotes, line breaks inside quotes, and either kind of line ending. */
export function readCsv(text: string): Table {
  const s = text.replace(/^\ufeff/, ''), counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
  for (let i = 0, q = false; i < s.length && (q || (s[i] !== '\n') || !Object.values(counts).some(Boolean)); i++) { if (s[i] === '"') q = !q; else if (!q && s[i]! in counts) counts[s[i]!]!++; }
  const by = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]![0], rows: string[][] = [[]]; let cell = '', quoted = false;
  const push = () => { rows.at(-1)!.push(cell.trim()); cell = ''; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (c === by) push();
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; push(); rows.push([]); }
    else cell += c;
  }
  push();
  return rows.filter(r => r.some(Boolean));
}
/** Excel in Arabic still saves CSV in an older alphabet table, so that is tried when the bytes are not UTF-8. */
export function decode(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1256').decode(bytes); }
}

export interface Sheet { head: string[]; columns: Columns; rows: Cell[][] }
const empty = (c: Cell) => c === null || c === undefined || String(c).trim() === '';
/** Finds the row of headings, which may come after a title, and what each column holds. */
export function readTable(table: Table): Sheet | null {
  const known = (r: Cell[]) => { const c: Columns = {}; r.forEach((x, i) => { const k = typeof x === 'string' ? HEAD.get(plainWord(x)) : undefined; if (k && c[k] === undefined) c[k] = i; }); return c; };
  const rows = table.filter(r => r.some(c => !empty(c))); let at = 0, best = 0;
  rows.slice(0, 20).forEach((r, i) => { const n = Object.keys(known(r)).length; if (n > best) { best = n; at = i; } });
  if (rows.length < 2 || at === rows.length - 1) return null;
  const width = Math.max(...rows.map(r => r.length));
  return { head: Array.from({ length: width }, (_, i) => (empty(rows[at]![i]) ? '' : String(rows[at]![i]).trim().slice(0, 40))), columns: known(rows[at]!), rows: rows.slice(at + 1) };
}

const word = (list: Record<string, string>) => { const m = new Map<string, string>(); for (const [k, v] of Object.entries(list)) for (const w of `${k}|${v}`.split('|')) m.set(plainWord(w), k); return (x: Cell) => m.get(plainWord(x)); };
const typeOf = word({ gold: 'ذهب|دهب|الذهب|الدهب|gold', silver: 'فضة|الفضة', stocks: 'سهم|أسهم|اسهم مصرية|stock|share|shares|equity|equities', funds: 'صندوق|صناديق|وثايق|وثائق|صندوق استثمار|fund|mutual fund|mutual funds|etf', cash: 'نقد|كاش|نقدي|فلوس|حساب|حساب بنكي|عملة|عملات|دولار|bank|bank account|currency|money', real_estate: 'عقار|عقارات|شقة|أرض|محل|فيلا|property|real estate|apartment|land|home|house', savings: 'شهادة|شهادات|شهادة ادخار|جمعية|شهادات وجمعيات|certificate|certificates|circle|cd', other: 'تاني|أخرى|اخري|أصول تانية|عربية|سيارة|car|others' });
const formOf = word({ bars: 'سبايك|سبيكة|سبائك|bar|ingot', coins: 'جنيهات|جنيه دهب|جنيه ذهب|عملات|جنيهات وعملات|coin', jewellery: 'مشغولات|مشغول|شبكة|jewelry|jewellery', home: 'سكني|شقة|فيلا|residential|apartment', shop: 'تجاري|محل|مكتب|commercial|office', land: 'أرض|ارض|plot', other: 'نوع تاني|other' });
const currencyOf = word({ EGP: 'جنيه|جنيه مصري|ج.م|ج م|جم|le|l.e.|pound|egyptian pound|e£', USD: 'دولار|دولار أمريكي|$|us$|dollar|us dollar', EUR: 'يورو|€|euro', SAR: 'ريال|ريال سعودي|riyal|saudi riyal', AED: 'درهم|درهم إماراتي|dirham', GBP: 'استرليني|جنيه استرليني|£|sterling|british pound', KWD: 'دينار|دينار كويتي|kuwaiti dinar' });
const GOLD: Record<string, string> = { 24: '1000', 22: '916.667', 21: '875', 18: '750', 999: '1000', 999.9: '1000', 1000: '1000', 916: '916.667', 916.7: '916.667', 875: '875', 750: '750' }, SILVER = ['999', '925', '900', '800'];

/** A number as the form takes it. Text it can't be sure about comes back with a question mark, so the form asks instead of guessing. */
export function numberText(c: Cell): string {
  if (typeof c === 'number') return Number.isFinite(c) ? new D(c).toDecimalPlaces(6).toFixed() : '';
  if (empty(c)) return '';
  const raw = String(c).trim(), s = raw.replace(/^(egp|usd|le|جنيه|ج\.?م\.?|\$|€|£)\s*|\s*(egp|usd|le|l\.e\.?|جنيه( مصري)?|ج\.?م\.?|\$|€|£|%|جرام|جم|g|gm|grams?)\.?$/gi, '').trim();
  // A comma counts as thousands only where thousands go. "1,5" could be one and a half.
  if (/[,٬]/.test(s) && !/^[\d٠-٩]{1,3}([,٬][\d٠-٩]{3})+([.٫][\d٠-٩]+)?$/.test(s)) return `${raw}?`;
  return readNumber(s) || raw;
}
/** Days come before months, as they are written in Egypt, unless the number can only be a month. */
export function dayText(c: Cell): string {
  if (empty(c)) return '';
  const iso = (y: number, m: number, d: number) => { const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, x = new Date(s); return !Number.isNaN(+x) && x.toISOString().startsWith(s) ? s : ''; };
  if (c instanceof Date) return Number.isNaN(+c) ? '' : c.toISOString().slice(0, 10);
  const s = String(c).replace(/[٠-٩]/g, x => String(x.charCodeAt(0) - 1632)).trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(s); if (m) return iso(+m[1]!, +m[2]!, +m[3]!);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(s); if (!m) return '';
  const y = m[3]!.length === 2 ? 2000 + +m[3]! : +m[3]!;
  return +m[2]! > 12 ? iso(y, +m[1]!, +m[2]!) : iso(y, +m[2]!, +m[1]!);
}

/** One row as answers to the add form. */
export function valuesFrom(row: Cell[], c: Columns, usual: Category): Values {
  const at = (k: Field) => (c[k] === undefined ? undefined : row[c[k]!]), text = (k: Field) => (empty(at(k)) ? '' : String(at(k)).trim().slice(0, 60)), num = (k: Field) => numberText(at(k)), read = (k: Field) => { const n = readNumber(num(k)); return n ? new D(n) : null; };
  const typed = plainWord(text('type')), category = typed ? typeOf(typed) ?? '' : usual, quantity = read('quantity'), metal = category === 'gold' || category === 'silver', whole = category === 'real_estate' || category === 'other';
  const v: Values = { category, name: text('name'), gift: 'no', form: '', currency: '', acquiredOn: dayText(at('date')) || text('date'), making: num('making'), own: whole ? num('own') || '100' : '', location: text('location'), kind: category === 'other' && typed !== 'other' ? text('type') : '' };
  const each = (total: D | null) => (total && quantity?.gt(0) ? total.div(quantity).toDecimalPlaces(6).toFixed() : '');
  v.quantity = whole ? '' : num('quantity') || (category === 'cash' ? num('value') : '');
  v.cost = num('cost') || (whole ? num('unitCost') : read('unitCost') && quantity ? read('unitCost')!.times(quantity).toDecimalPlaces(2).toFixed() : '');
  // Gold, silver and currencies follow the market, so a price in the file is left out.
  v.price = metal || category === 'cash' ? '' : whole ? num('value') || num('price') : num('price') || each(read('value'));
  if (metal) {
    const n = /[\d٠-٩]+([.٫][\d٠-٩]+)?/.exec(text('purity')), p = n ? new D(readNumber(n[0]) ?? 0) : null, k = p && (p.lte(1) ? p.times(1000) : p).toFixed();
    v.fineness = k ? (category === 'gold' ? GOLD[k] ?? '' : SILVER.includes(k) ? k : '') : '';
  }
  const f = formOf(at('form')) ?? (category === 'real_estate' ? formOf(at('type')) : undefined);
  v.form = formsOf(category as Category).find(x => x === f) ?? '';
  v.currency = CURRENCIES.find(x => x === currencyOf(at('currency'))) ?? (empty(at('currency')) ? 'EGP' : text('currency').toUpperCase());
  return v;
}

/** The same asset seems to be there already: by name, or for gold and silver by weight and purity. */
export function alreadyThere(v: Values, p: Portfolio, count: (id: string) => D): boolean {
  const n = readNumber(v.quantity), name = plainWord(v.name);
  return p.assets.some(a => a.category === v.category && (count(a.id).gt(0)) && (a.unit === 'gram' ? Number(a.fineness) === Number(v.fineness) && !!n && count(a.id).eq(n) : !!name && plainWord(a.name) === name && (a.category !== 'cash' || a.currency === v.currency)));
}
export const rowKey = (v: Values) => JSON.stringify([v.category, plainWord(v.name), v.quantity, v.fineness, v.currency, v.cost, v.acquiredOn, v.price]);

export const EXAMPLE: Record<'ar' | 'en', string[][]> = {
  ar: [['ذهب', '', '10', '21', 'مشغولات', '', '52000', '', '2000', '15/03/2025', ''], ['أسهم', 'اسم السهم', '100', '', '', 'EGP', '8000', '95', '', '01/06/2025', ''], ['نقد', 'حساب التوفير', '25000', '', '', 'EGP', '', '', '', '', ''], ['نقد', 'دولار في البيت', '500', '', '', 'USD', '24000', '', '', '10/01/2025', ''], ['عقارات', 'شقة', '', '', 'سكني', '', '1500000', '2000000', '', '20/02/2020', 'القاهرة']],
  en: [['Gold', '', '10', '21', 'Jewellery', '', '52000', '', '2000', '15/03/2025', ''], ['Stocks', 'Name of the share', '100', '', '', 'EGP', '8000', '95', '', '01/06/2025', ''], ['Cash', 'Savings account', '25000', '', '', 'EGP', '', '', '', '', ''], ['Cash', 'Dollars at home', '500', '', '', 'USD', '24000', '', '', '10/01/2025', ''], ['Real estate', 'Flat', '', '', 'Residential', '', '1500000', '2000000', '', '20/02/2020', 'Cairo']],
};
const SHOWN: Field[] = ['type', 'name', 'quantity', 'purity', 'form', 'currency', 'cost', 'price', 'making', 'date', 'location'];
/** The example file, with the mark that tells Excel to read it as UTF-8. */
export const template = (lang: 'ar' | 'en') => `\ufeff${[SHOWN.map(k => FIELDS[k][0][lang === 'ar' ? 0 : 1]), ...EXAMPLE[lang]].map(r => r.map(c => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\r\n')}\r\n`;
export const isCategory = (x: string | undefined): x is Category => CATEGORIES.some(c => c === x);

/** Checks one row exactly as the add form would. Used for the preview, and again on the server before saving. */
export function prepareRow(v: Values, ids: { asset: string; tx: string }, c: Omit<Context, 'portfolio'>): Prepared {
  const p = prepareAsset(v, ids, { ...c, portfolio: { assets: [], liabilities: [], transactions: [] } }), t = tr(c.lang);
  if (v.category === 'savings' || v.category === 'lent') return { errors: { category: t(['الشهادات والجمعيات والسلف بتتضاف من صفحتها، عشان مواعيدها.', 'Certificates, circles and loans are added from their own page, because of their dates.']) } };
  return CURRENCIES.some(x => x === v.currency) ? p : { errors: { ...p.errors, currency: t(['العملة دي مش مدعومة.', 'This currency is not supported.']) } };
}
