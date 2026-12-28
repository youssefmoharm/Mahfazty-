// One planner for a wedding, school fees and the season of Ramadan and Eid: what it costs, who pays, what is left and how much
// to put aside each month. It never moves money: balances change only when something is recorded as a transaction.
import { D } from './ledger';
import { shiftDay, type Pair } from './i18n';
import { addMonths } from './savings';

export const KINDS = ['wedding', 'school', 'season'] as const;
export type PlanKind = (typeof KINDS)[number];
export const PAYERS = ['groom', 'bride', 'groom_family', 'bride_family', 'together'] as const;
export type Payer = (typeof PAYERS)[number];
export const PAYER: Record<Payer, Pair> = { groom: ['العريس', 'Groom'], bride: ['العروسة', 'Bride'], groom_family: ['أهل العريس', 'Groom’s family'], bride_family: ['أهل العروسة', 'Bride’s family'], together: ['بالنص', 'Shared equally'] };
export type Mine = 'all' | Exclude<Payer, 'together'>;
export interface PlanItem { id: string; name: string; planned: string; paid: string; /** What the same thing cost the time before. */ last: string | null; payer: Payer | null; dueOn: string | null }
export interface Plan { id: string; kind: PlanKind; name: string; dueOn: string | null; saved: string; mine: Mine; items: PlanItem[] }
export const MOST = 80;

/** Names to start from, without prices: those are for the person to find out. */
export const STARTERS: Record<PlanKind, { name: Pair; items: [Pair, Payer | null][] }> = {
  wedding: { name: ['الفرح والجهاز', 'Wedding and gehaz'], items: [[['الشبكة', 'Shabka'], 'groom'], [['العفش', 'Furniture'], 'groom'], [['الأجهزة الكهربائية', 'Appliances'], 'bride'], [['المطبخ', 'Kitchen'], 'together'], [['المفروشات والستاير', 'Linens and curtains'], 'bride'], [['أدوات المطبخ والسفرة', 'Kitchen and tableware'], 'bride'], [['التشطيب', 'Finishing the flat'], 'groom'], [['القاعة', 'Venue'], 'groom'], [['فستان الفرح', 'Wedding dress'], 'together'], [['البدلة', 'Suit'], 'groom'], [['التصوير', 'Photography'], 'groom'], [['كتب الكتاب', 'Marriage contract'], 'groom']] },
  school: { name: ['مصاريف المدرسة', 'School fees'], items: [[['مصاريف الترم الأول', 'First term fees'], null], [['مصاريف الترم التاني', 'Second term fees'], null], [['الكتب', 'Books'], null], [['اليونيفورم', 'Uniform'], null], [['الباص', 'School bus'], null], [['الأدوات والشنطة', 'Supplies and bag'], null]] },
  season: { name: ['رمضان والعيد', 'Ramadan and Eid'], items: [[['ياميش وتموين رمضان', 'Ramadan groceries'], null], [['العزومات', 'Iftar guests'], null], [['زكاة الفطر والصدقات', 'Zakat al-fitr and charity'], null], [['لبس العيد', 'Eid clothes'], null], [['الكحك والبسكوت', 'Kahk and biscuits'], null], [['العيديات', 'Eidiya'], null], [['خروجات العيد', 'Eid outings'], null]] },
};

const sum = <T>(list: T[], f: (x: T) => D) => list.reduce((s, x) => s.plus(f(x)), new D(0)), left = (x: PlanItem) => D.max(0, new D(x.planned).minus(x.paid));
/** How much of an item falls on the side the person is saving for. */
const part = (x: PlanItem, mine: Mine) => (mine === 'all' || x.payer === mine || !x.payer ? 1 : x.payer === 'together' && (mine === 'groom' || mine === 'bride') ? 0.5 : 0);
export interface PlanState {
  planned: D; paid: D; left: D; over: D; last: D | null;
  /** Of what is left, the person's own share, and what is not set aside yet. */
  share: D; toSave: D;
  /** Whole months until the last day something is due, and what each one needs so that nothing is late. */
  months: number | null; monthly: D | null; lastDay: string | null;
  late: PlanItem[]; next: PlanItem | null; done: boolean;
  payers: { payer: Payer; planned: D; paid: D }[];
}
/** Whole months between two days, and at least one. */
export const monthsTo = (today: string, day: string) => { let n = 0; while (n < 600 && addMonths(today, n + 1) <= day) n++; return Math.max(1, n); };
export function planState(p: Plan, today: string): PlanState {
  const open = p.items.filter(x => left(x).gt(0)), share = sum(open, x => left(x).times(part(x, p.mine))), toSave = D.max(0, share.minus(p.saved));
  const day = (x: PlanItem) => x.dueOn ?? p.dueOn, days = [...new Set(open.flatMap(x => day(x) ?? []))].sort(), future = days.filter(d => d > today);
  // Money set aside goes to whatever is due first, so an early term can ask for more each month than a later one.
  const need = future.map(d => { const upTo = sum(open.filter(x => (day(x) ?? '9999') <= d), x => left(x).times(part(x, p.mine))); return D.max(0, upTo.minus(p.saved)).div(monthsTo(today, d)); });
  const lasts = p.items.filter(x => x.last !== null), dated = open.filter(x => x.dueOn);
  return {
    planned: sum(p.items, x => new D(x.planned)), paid: sum(p.items, x => new D(x.paid)), left: sum(open, left), over: sum(p.items, x => D.max(0, new D(x.paid).minus(x.planned))), last: lasts.length ? sum(lasts, x => new D(x.last!)) : null, share, toSave,
    months: future.length ? monthsTo(today, future.at(-1)!) : null, monthly: need.length ? D.max(...need) : null, lastDay: future.at(-1) ?? days.at(-1) ?? p.dueOn,
    late: dated.filter(x => x.dueOn! <= today), next: dated.filter(x => x.dueOn! > today).sort((a, b) => a.dueOn!.localeCompare(b.dueOn!))[0] ?? null, done: p.items.some(x => new D(x.planned).gt(0) || new D(x.paid).gt(0)) && !open.length,
    payers: PAYERS.flatMap(payer => { const mine = p.items.filter(x => x.payer === payer); return mine.length ? [{ payer, planned: sum(mine, x => new D(x.planned)), paid: sum(mine, x => new D(x.paid)) }] : []; }),
  };
}

/** The next year's plan from this one: what was spent becomes the figure to compare with, and the days move a year on. */
export function nextYear(p: Plan, name: string, dueOn: string | null): Omit<Plan, 'id'> {
  const on = (d: string | null) => (d ? p.kind === 'season' && p.dueOn && dueOn ? shiftDay(d, Math.round((Date.parse(dueOn) - Date.parse(p.dueOn)) / 864e5)) : addMonths(d, 12) : null);
  return { kind: p.kind, name, dueOn: dueOn ?? on(p.dueOn), saved: '0', mine: p.mine, items: p.items.map(x => { const spent = new D(x.paid).gt(0) ? x.paid : new D(x.planned).gt(0) ? x.planned : null; return { ...x, id: crypto.randomUUID(), planned: spent ?? '0', paid: '0', last: spent, dueOn: on(x.dueOn) }; }) };
}

const HIJRI = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
export function hijri(d: string): { year: number; month: number; day: number } { const p = Object.fromEntries(HIJRI.formatToParts(new Date(`${d}T12:00:00Z`)).map(x => [x.type, x.value])); return { year: parseInt(p.year!, 10), month: Number(p.month), day: Number(p.day) }; }
/** The next Ramadan and the Eids after it, from the Umm al-Qura calendar. The sighting of the moon can move each by a day. */
export function season(today: string): { year: number; ramadan: string; fitr: string; adha: string } {
  const find = (from: string, month: number, day: number) => { for (let i = 0; i < 400; i++) { const d = shiftDay(from, i), h = hijri(d); if (h.month === month && h.day === day) return d; } throw new Error('No such day in the Hijri calendar'); };
  // While Ramadan or the days before Eid are on, that season is still the one being planned.
  const h = hijri(today), ramadan = h.month === 9 ? find(shiftDay(today, -h.day), 9, 1) : find(today, 9, 1);
  return { year: hijri(ramadan).year, ramadan, fitr: find(ramadan, 10, 1), adha: find(ramadan, 12, 10) };
}

/** Keeps a stored list of items only as far as it makes sense. */
export function readItems(x: unknown): PlanItem[] {
  const amount = (v: unknown) => (typeof v === 'string' && /^\d{1,15}(\.\d{1,2})?$/.test(v) ? v : null), day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : null);
  return (Array.isArray(x) ? x : []).slice(0, MOST).flatMap((i: Partial<Record<keyof PlanItem, unknown>>): PlanItem[] => (i && typeof i.id === 'string' && typeof i.name === 'string' && i.name.trim() ? [{ id: i.id, name: i.name.slice(0, 60), planned: amount(i.planned) ?? '0', paid: amount(i.paid) ?? '0', last: amount(i.last), payer: PAYERS.find(p => p === i.payer) ?? null, dueOn: day(i.dueOn) }] : []));
}
