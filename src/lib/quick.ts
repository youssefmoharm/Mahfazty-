// Turns one sentence into a filled-in form. The rules here run in the browser and cover the usual sentences;
// anything they are not sure of can go to a model, which answers in the same shape. Either way the person checks and saves.
import { D } from './ledger';
import { plainWord } from './import';
import { formsOf, PURITY, type Pair } from './i18n';
import type { Values } from './entry';
import { CATEGORIES, CURRENCIES, type Asset, type Category, type Currency, type Portfolio } from './types';

export const QUICK_CONSENT: Pair = [
  'موافق إن تسجيل صوتي لما أستخدم المايك، والجملة اللي أكتبها لما التطبيق مايفهمهاش لوحده، يتبعتوا لشركة Groq في أمريكا عشان تحوّلهم لبيانات. أسماء أصولي وأرقامي التانية واسمي وإيميلي مش بيتبعتوا معاهم. شروط Groq بتمنعها تدرّب عليهم من غير إذن. محفظتى مش بتحفظ التسجيل ولا الجملة، ومفيش حاجة بتتسجل غير لما أراجعها وأحفظها.',
  'I agree that the recording of my voice when I use the microphone, and a sentence I type when the app can’t read it by itself, are sent to Groq in the United States to be turned into an entry. My other assets and figures, my name and my email are not sent with them. Groq’s terms do not let it train on them without permission. Mahfazty does not keep the recording or the sentence, and nothing is recorded until I check it and save it.',
];
export const ACTIONS = ['buy', 'sell', 'deposit', 'withdraw', 'transfer', 'dividend', 'rent', 'interest', 'fee', 'value', 'borrow', 'repay'] as const;
export type Action = (typeof ACTIONS)[number];
/** What a sentence says. Amounts are plain decimal text. */
export interface Heard { action: Action; kind?: Category; name?: string; quantity?: string; karat?: string; form?: string; amount?: string; /** The amount is for one share, gram or unit. */ each?: boolean; currency?: Currency; date?: string; gift?: boolean }

const WORDS: Record<string, number> = {}, put = (n: number, list: string) => { for (const w of list.split('|')) WORDS[plainWord(w)] = n; };
([[1, 'واحد|واحدة|one'], [2, 'اتنين|اثنين|two'], [3, 'تلاتة|تلات|ثلاثة|ثلاث|three'], [4, 'اربعة|اربع|four'], [5, 'خمسة|خمس|five'], [6, 'ستة|ست|six'], [7, 'سبعة|سبع|seven'], [8, 'تمانية|تمن|ثمانية|eight'], [9, 'تسعة|تسع|nine'], [10, 'عشرة|عشر|ten'], [11, 'حداشر'], [12, 'اتناشر'], [13, 'تلتاشر'], [14, 'اربعتاشر'], [15, 'خمستاشر'], [16, 'ستاشر'], [17, 'سبعتاشر'], [18, 'تمنتاشر'], [19, 'تسعتاشر'], [20, 'عشرين|twenty'], [30, 'تلاتين|ثلاثين|thirty'], [40, 'اربعين|forty'], [50, 'خمسين|fifty'], [60, 'ستين|sixty'], [70, 'سبعين|seventy'], [80, 'تمانين|ثمانين|eighty'], [90, 'تسعين|ninety'], [100, 'مية|ميه|مائة'], [200, 'ميتين|مئتين'], [300, 'تلتمية|ثلاثمائة'], [400, 'ربعمية'], [500, 'خمسمية|خمسمائة'], [600, 'ستمية'], [700, 'سبعمية'], [800, 'تمنمية'], [900, 'تسعمية']] as [number, string][]).forEach(([n, w]) => put(n, w));
const SCALE: Record<string, number> = { الف: 1e3, الاف: 1e3, تلاف: 1e3, thousand: 1e3, k: 1e3, مليون: 1e6, ملايين: 1e6, million: 1e6, m: 1e6, مليار: 1e9, billion: 1e9 }, DOUBLE: Record<string, number> = { الفين: 2e3, مليونين: 2e6 };

/** One spelling for everything, with every number written in digits: "خمسة وعشرين ألف" becomes 25000. */
export function normal(text: string): string[] {
  const s = text.normalize('NFKC').toLowerCase().replace(/[\u064b-\u0652\u0640\u200e\u200f]/g, '').replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/٫/g, '.').replace(/(\d)[,٬](?=\d{3}(?!\d))/g, '$1').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/\$\s*(\d[\d.]*)/g, '$1 دولار ').replace(/€\s*(\d[\d.]*)/g, '$1 يورو ').replace(/£\s*(\d[\d.]*)/g, '$1 جنيه ').replace(/[^\p{L}\p{N}./%-]+/gu, ' ').replace(/([^\d\s./-])(?=\d)/g, '$1 ').replace(/(\d)(?=[^\d\s./%-])/g, '$1 ').replace(/[.](?!\d)/g, ' ').trim();
  const metal = /ذهب|دهب|gold|جنيه دهب|silver|فضه/.test(s), raw = s.split(/\s+/).flatMap(w => (/^(ب|ل)/.test(w) && w.length > 2 && (WORDS[w.slice(1)] || SCALE[w.slice(1)] || DOUBLE[w.slice(1)]) ? [w[0]!, w.slice(1)] : [w])), out: string[] = [];
  let total = 0, now = 0, scale = 1, open = false;
  const close = () => { if (open) out.push(new D(total).plus(now).toFixed()); total = now = 0; scale = 1; open = false; };
  // "مليون و200 ألف" is one number, while "500 و 700" is two.
  for (let i = 0; i < raw.length - 1; i++) if (raw[i] === 'و' && /^\d/.test(raw[i + 1]!)) raw.splice(i, 2, `و${raw[i + 1]}`);
  raw.forEach(w => {
    if (/^و\d/.test(w) && !total) { close(); out.push('و'); w = w.slice(1); }
    const joined = open && w.startsWith('و'), x = joined ? w.slice(1) : w, digits = /^\d+(\.\d+)?$/.test(x), n = digits ? Number(x) : WORDS[x];
    if (x === 'k' && metal && open && [18, 21, 22, 24].includes(now) && !total) { close(); out.push('karat'); return; }
    if (n !== undefined && (digits || !open || joined || now === 0)) { if (open && !joined && now) close(); now += n; open = true; return; }
    if (DOUBLE[x]) { total += DOUBLE[x]; scale = DOUBLE[x] / 2; open = true; return; }
    if (SCALE[x] && (open || x.length > 1) && !(x === 'm' && !open)) { total = new D(now || 1).times(SCALE[x]).plus(total).toNumber(); now = 0; scale = SCALE[x]; open = true; return; }
    if (open && (w === 'ونص' || w === 'وربع')) { const part = scale * (w === 'ونص' ? 0.5 : 0.25); if (now) now += now >= 1 && scale > 1 ? 0 : part; else total += part; return; }
    close(); out.push(w);
  });
  close(); return out;
}

const DAYS = 864e5, MONTHS = ['يناير|january|jan', 'فبراير|february|feb', 'مارس|march|mar', 'ابريل|april|apr', 'مايو|may', 'يونيو|يونيه|june|jun', 'يوليو|يوليه|july|jul', 'اغسطس|august|aug', 'سبتمبر|september|sep', 'اكتوبر|october|oct', 'نوفمبر|november|nov', 'ديسمبر|december|dec'].map(m => m.split('|'));
/** Takes the date out of the sentence, so its numbers are not read as money. */
function takeDate(words: string[], today: string): string | undefined {
  const back = (n: number) => new Date(Date.parse(today) - n * DAYS).toISOString().slice(0, 10), cut = (i: number, n: number) => { words.splice(i, n); };
  const real = (y: number | null, m: number, d: number) => { const at = (yy: number) => { const s = `${yy}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, x = new Date(s); return !Number.isNaN(+x) && x.toISOString().startsWith(s) ? s : undefined; }, this_ = Number(today.slice(0, 4)); if (y !== null) return at(y < 100 ? 2000 + y : y); const s = at(this_); return s && s > today ? at(this_ - 1) : s; };
  for (let i = 0; i < words.length; i++) {
    const w = words[i]!;
    if ((w === 'اول') && words[i + 1] === 'امبارح') { cut(i, 2); return back(2); }
    if (w === 'امبارح' || w === 'yesterday' || w === 'مبارح') { cut(i, 1); return back(1); }
    if (['النهارده', 'انهارده', 'النهاردا', 'today'].includes(w)) { cut(i, 1); return today; }
    const slash = /^(\d{1,4})[/-](\d{1,2})(?:[/-](\d{1,4}))?$/.exec(w);
    if (slash) { const [a, b, c] = [Number(slash[1]), Number(slash[2]), slash[3] ? Number(slash[3]) : null], d = a > 31 ? (c ? real(a, b, c) : undefined) : real(c, b, a); if (d) { cut(i, 1); return d; } }
    const m = MONTHS.findIndex(list => list.includes(w));
    if (m >= 0) { const num = (x: string | undefined, max: number) => (/^\d{1,4}$/.test(x ?? '') && Number(x) <= max ? Number(x) : null), before = num(words[i - 1], 31), after = num(words[i + 1], 31), day = before ?? after; if (day) { const y = i + (before ? 1 : 2), year = /^(19|20)\d\d$/.test(words[y] ?? '') ? Number(words[y]) : null, d = real(year, m + 1, day); if (d) { cut(before ? i - 1 : i, 2 + (year ? 1 : 0)); return d; } } }
  }
}

const VERBS: [Action, string][] = [
  ['transfer', 'حولت|نقلت|transferred|transfer|moved'], ['repay', 'سددت|قسط|repaid|repay|installment'], ['borrow', 'استلفت|اقترضت|قرض|borrowed|loan'], ['rent', 'ايجار|الايجار|rent'],
  ['sell', 'بعت|sold|sell'], ['interest', 'عائد|العائد|فوائد|فايده|interest'], ['dividend', 'توزيعات|كوبون|dividend|dividends'], ['buy', 'اشتريت|شريت|جبت|bought|buy|purchased|عندي|معايا|own|have'],
  ['withdraw', 'سحبت|صرفت|withdrew|withdraw|spent'], ['deposit', 'اودعت|حطيت|ضفت|قبضت|استلمت|deposited|deposit|added|received'], ['fee', 'مصاريف|رسوم|صيانه|fee|fees'], ['value', 'سعر|price|يساوي|worth'],
];
const KIND: [Category, string][] = [['gold', 'ذهب|دهب|الدهب|الذهب|gold|سبيكه'], ['silver', 'فضه|الفضه|silver'], ['stocks', 'سهم|اسهم|الاسهم|share|shares|stock|stocks'], ['funds', 'وثيقه|وثايق|وثائق|صندوق|fund|units'], ['real_estate', 'شقه|الشقه|عقار|ارض|محل|فيلا|flat|apartment|house|land|villa|property'], ['other', 'عربيه|سياره|car']];
const MONEY: Record<string, Currency> = { جنيه: 'EGP', جنيهات: 'EGP', egp: 'EGP', pounds: 'EGP', pound: 'EGP', le: 'EGP', دولار: 'USD', دولارات: 'USD', usd: 'USD', dollar: 'USD', dollars: 'USD', يورو: 'EUR', eur: 'EUR', euro: 'EUR', euros: 'EUR', استرليني: 'GBP', gbp: 'GBP', ريال: 'SAR', sar: 'SAR', درهم: 'AED', aed: 'AED', دينار: 'KWD', kwd: 'KWD' };
const FORMS: Record<string, string> = { سبيكه: 'bars', سبايك: 'bars', سبائك: 'bars', bar: 'bars', bars: 'bars', عملات: 'coins', coin: 'coins', coins: 'coins', مشغولات: 'jewellery', شبكه: 'jewellery', خاتم: 'jewellery', سلسله: 'jewellery', غوايش: 'jewellery', jewellery: 'jewellery', jewelry: 'jewellery', ring: 'jewellery', necklace: 'jewellery' };
const UNIT = new Set('جرام|جرامات|جم|g|gm|gram|grams|سهم|اسهم|share|shares|وثيقه|وثايق|وثائق|unit|units'.split('|')), PRICE = new Set('ب|بسعر|بمبلغ|بقيمه|مقابل|for|at|paid|دفعت|بقي|is|now'.split('|')), EACH = new Set('للجرام|للسهم|للواحد|للوثيقه|each|الجرام|السهم'.split('|')), STOP = new Set([...PRICE, ...EACH, 'من', 'في', 'علي', 'from', 'in', 'to', 'on', 'يوم', 'عيار', 'karat', 'carat']);
const isNumber = (w: string | undefined): w is string => /^\d+(\.\d+)?$/.test(w ?? ''), find = <T,>(words: string[], list: [T, string][]) => list.find(([, l]) => l.split('|').some(w => words.includes(w)))?.[0];

/** Reads a sentence by rule. `sure` is false when something in it was left unexplained. */
export function hear(text: string, today: string): { heard: Heard; sure: boolean } | null {
  const words = normal(text), date = takeDate(words, today), kind = find(words, KIND); let action = find(words, VERBS);
  if (!action) return null;
  if (/بقي|دلوقتي|now/.test(words.join(' ')) && words.some(w => w === 'سعر' || w === 'price')) action = 'value';
  const used = new Set<number>(), h: Heard = { action }, take = (i: number) => { used.add(i); return words[i]!; }; if (kind) h.kind = kind; if (date) h.date = date;
  words.forEach((w, i) => {
    if ((w === 'عيار') && isNumber(words[i + 1])) h.karat = take(i + 1); else if ((w === 'karat' || w === 'carat' || w === 'قيراط') && isNumber(words[i - 1])) h.karat = take(i - 1);
    if (FORMS[w] && (kind === 'gold' || kind === 'silver')) h.form = FORMS[w]; if (['هديه', 'gift'].includes(w)) h.gift = true;
  });
  const metal = kind === 'gold' || kind === 'silver';
  words.forEach((w, i) => { if (!isNumber(w) || used.has(i)) return; if (UNIT.has(words[i + 1] ?? '') && h.quantity === undefined) h.quantity = take(i); });
  words.forEach((w, i) => {
    if (!isNumber(w) || used.has(i)) return;
    const c = MONEY[words[i + 1] ?? ''], priced = PRICE.has(words[i - 1] ?? '');
    // "bought 500 dollars for 24,000": what is bought is the dollars, and what follows is their price.
    if (c && c !== 'EGP' && !priced && (action === 'buy' || action === 'sell') && !kind && h.quantity === undefined) { h.quantity = take(i); h.currency = c; h.kind = 'cash'; return; }
    if ((priced || c) && h.amount === undefined) { h.amount = take(i); if (c && h.kind !== 'cash') h.currency = c; h.each = words[i - 1] === 'بسعر' || words[i - 1] === 'at' || [words[i + 1], words[i + 2]].some(x => EACH.has(x ?? '')) || undefined; }
  });
  const rest = words.flatMap((w, i) => (isNumber(w) && !used.has(i) ? [i] : []));
  if (rest.length === 1) { if (metal || kind === 'stocks' || kind === 'funds' ? h.amount !== undefined && h.quantity === undefined : false) h.quantity = take(rest[0]!); else if (h.amount === undefined) h.amount = take(rest[0]!); }
  if (action === 'buy' && !metal && kind && h.kind !== 'cash') {
    // A new name sits between the kind of thing and its price: "100 shares of CIB for 8,000".
    const own = KIND.find(([k]) => k === kind)![1].split('|'), whole = kind === 'real_estate' || kind === 'other', at = words.findIndex(w => own.includes(w)), name: string[] = whole ? [words[at]!] : [];
    for (let i = at + 1; i < words.length && !PRICE.has(words[i]!) && !isNumber(words[i]) && !(STOP.has(words[i]!) && !whole); i++) if (!['of', 'the'].includes(words[i]!) && !MONEY[words[i]!]) name.push(words[i]!);
    // The spelling the person typed is kept.
    const typed = text.split(/[\s,،]+/); if (name.length) h.name = name.map(w => typed.find(x => plainWord(x) === plainWord(w)) ?? w).join(' ').slice(0, 60);
  }
  const need = h.amount !== undefined || !!h.gift, units = metal || kind === 'stocks' || kind === 'funds' || h.kind === 'cash', enough = need && (!(units && (action === 'buy' || action === 'sell')) || h.quantity !== undefined) && (action !== 'buy' || !!h.kind) && (action !== 'buy' || !(kind === 'stocks' || kind === 'funds') || !!h.name);
  return { heard: h, sure: enough && !words.some((w, i) => isNumber(w) && !used.has(i)) };
}

const has = <T extends string>(list: readonly T[], x: unknown): T | undefined => list.find(y => y === x);
/** Keeps only what fits from a model's answer. */
export function readHeard(x: unknown, today: string): Heard | null {
  const o = (x ?? {}) as Record<string, unknown>, action = has(ACTIONS, o.action), num = (v: unknown) => { const s = String(v ?? '').replace(/,/g, ''); return /^\d{1,12}(\.\d{1,6})?$/.test(s) && Number(s) > 0 ? new D(s).toFixed() : undefined; }; if (!action) return null;
  const date = typeof o.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.date) && !Number.isNaN(Date.parse(o.date)) && o.date <= today && o.date >= '1950-01-01' ? o.date : undefined;
  return { action, kind: has(CATEGORIES, o.kind), name: typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 60) : undefined, quantity: num(o.quantity), karat: num(o.karat), form: typeof o.form === 'string' ? o.form : undefined, amount: num(o.amount), each: o.each === true || undefined, currency: has(CURRENCIES, o.currency), date, gift: o.gift === true || undefined };
}

export type Filled = { form: 'asset'; category: Category; values: Values; unlinked?: boolean } | { form: 'tx'; values: Values } | { form: 'none'; why: 'asset' | 'debt' | 'cash' | 'savings' };
const COMMON = new Set('حساب|بنك|البنك|شقه|شركه|سهم|صندوق|عيار|دهب|ذهب|gold|bank|account|the|share|fund|مشغولات|سبايك|21|18|24|22|قرض|loan'.split('|'));
/** Fits what was heard to the person's own assets, accounts and debts. */
export function fill(h: Heard, text: string, p: Portfolio, count: (id: string) => number, today: string): Filled {
  const said = ` ${plainWord(text)} ${plainWord(h.name)} `, score = (name: string) => { const n = plainWord(name); return said.includes(` ${n} `) ? 1000 + n.length : n.split(' ').filter(w => w.length > 2 && !COMMON.has(w) && (said.includes(` ${w} `) || said.includes(` ال${w} `) || said.includes(` لل${w.replace(/^ال/, '')} `))).join('').length; };
  const place = (name: string) => Math.min(...plainWord(name).split(' ').filter(w => w.length > 2 && !COMMON.has(w)).map(w => said.indexOf(w.replace(/^ال/, ''))).filter(i => i >= 0), 1e6);
  const best = <T extends { name: string }>(list: T[]) => list.map(x => ({ x, s: score(x.name) })).filter(r => r.s > 0).sort((a, b) => b.s - a.s).map(r => r.x), held = p.assets.filter(a => count(a.id) > 0), cash = held.filter(a => a.category === 'cash');
  const date = h.date ?? today, currency = h.currency ?? 'EGP', fineness = (k: Category) => (k === 'gold' ? { 24: '1000', 22: '916.667', 21: '875', 18: '750' }[h.karat ?? ''] : PURITY.silver.find(x => x[0] === h.karat)?.[0]), each = h.each && h.quantity && h.amount ? new D(h.amount).times(h.quantity).toDecimalPlaces(2).toFixed() : undefined, total = each ?? h.amount ?? '';
  const tx = (values: Values): Filled => ({ form: 'tx', values: { date, ...values } }), account = best(cash).find(a => a.currency === currency)?.id ?? '', of = (kinds: Category[]) => { const list = held.filter(a => kinds.includes(a.category)), named = best(list); return named[0] ?? (list.length === 1 ? list[0] : undefined); };
  const thing = (): Asset | undefined => {
    const named = best(held.filter(a => (!h.kind || a.category === h.kind) && !(a.category === 'cash' && h.kind !== 'cash')))[0]; if (named) return named;
    const same = held.filter(a => a.category === h.kind && (h.kind !== 'cash' || a.currency === currency) && (!h.karat || Number(a.fineness) === Number(fineness(h.kind!)))); return same.length === 1 || h.kind === 'gold' || h.kind === 'silver' ? same[0] : undefined;
  };
  switch (h.action) {
    case 'deposit': case 'withdraw': { const a = best(cash).find(x => !h.currency || x.currency === currency) ?? cash.find(x => x.currency === currency); if (a) return tx({ type: h.action, assetId: a.id, amount: total }); return h.action === 'deposit' ? { form: 'asset', category: 'cash', values: { currency, quantity: total, name: h.name ?? '' } } : { form: 'none', why: 'cash' }; }
    case 'transfer': { const two = best(cash).sort((a, b) => place(a.name) - place(b.name)); return cash.length > 1 ? tx({ type: 'transfer', assetId: two[0]?.id ?? '', toAssetId: two[1]?.id ?? '', amount: total }) : { form: 'none', why: 'cash' }; }
    case 'borrow': return tx({ type: 'borrow', name: h.name ?? '', amount: total, currency, accountId: account });
    case 'repay': { const d = best(p.liabilities)[0] ?? (p.liabilities.length === 1 ? p.liabilities[0] : undefined); return d ? tx({ type: 'repay', liabilityId: d.id, amount: total, accountId: account }) : { form: 'none', why: 'debt' }; }
    case 'rent': { const a = of(['real_estate']); return a ? tx({ type: 'dividend', assetId: a.id, amount: total, currency, accountId: account }) : { form: 'none', why: 'asset' }; }
    case 'dividend': { const a = of(['stocks', 'funds']); return a ? tx({ type: 'dividend', assetId: a.id, amount: total, currency, accountId: account }) : { form: 'none', why: 'asset' }; }
    case 'interest': { const a = of(['savings', 'cash']); return a ? tx({ type: 'interest', assetId: a.id, amount: total, currency, accountId: account }) : { form: 'none', why: 'asset' }; }
    case 'fee': { const a = best(held)[0] ?? of(['real_estate']); return a ? tx({ type: 'fee', assetId: a.id, amount: total, currency, accountId: account }) : { form: 'none', why: 'asset' }; }
    case 'value': { const a = thing(); return a ? tx({ type: 'value', assetId: a.id, price: h.amount ?? '' }) : { form: 'none', why: 'asset' }; }
    case 'sell': { const a = thing(); return a && !(a.category === 'cash' && a.currency === 'EGP') ? tx({ type: 'sell', assetId: a.id, quantity: a.unit === 'own' ? h.quantity ?? '100' : h.quantity ?? '', amount: total, currency: h.kind === 'cash' ? 'EGP' : currency, accountId: a.category === 'cash' ? '' : account }) : { form: 'none', why: 'asset' }; }
    case 'buy': {
      const k = h.kind; if (k === 'savings' || k === 'lent') return { form: 'none', why: 'savings' }; if (!k) return { form: 'none', why: 'asset' };
      if (k === 'cash' && currency === 'EGP') return fill({ ...h, action: 'deposit', amount: h.amount ?? h.quantity }, text, p, count, today);
      const old = k === 'stocks' || k === 'funds' ? best(held.filter(a => a.category === k))[0] : k === 'cash' ? cash.find(a => a.currency === currency) : undefined;
      if (old && !h.gift) return tx({ type: 'buy', assetId: old.id, quantity: h.quantity ?? '', amount: total, currency: k === 'cash' ? 'EGP' : currency, accountId: k === 'cash' ? '' : account });
      const metal = k === 'gold' || k === 'silver', whole = k === 'real_estate' || k === 'other', one = h.quantity && total ? new D(total).div(h.quantity).toDecimalPlaces(4).toFixed() : '';
      return { form: 'asset', category: k, ...(account ? { unlinked: true } : {}), values: { name: metal ? '' : h.name ?? '', quantity: whole ? '' : h.quantity ?? '', cost: total, acquiredOn: date, gift: h.gift ? 'yes' : 'no', ...(k === 'stocks' || k === 'funds' ? { price: one, currency } : k === 'cash' ? { currency } : whole ? { price: total } : { fineness: fineness(k) ?? (k === 'gold' ? '875' : '999') }), ...(formsOf(k).includes(h.form ?? '') ? { form: h.form! } : {}) } };
    }
  }
}
