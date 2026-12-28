// Money that is coming or due: loan installments, rent, certificates, savings circles and the person's own reminders,
// put on one calendar. What was paid or received is always read from the transactions. No database or screen code here.
import type { Alert } from './alerts';
import { shiftDay, tr, type Lang, type Pair } from './i18n';
import type { Plan } from './plans';
import { D } from './ledger';
import { addMonths, cashIn, certificateState, circleState, payDay, payouts, recordInterest, type Plans } from './savings';
import type { Currency, Portfolio, Tx } from './types';

export interface DebtPlan { liabilityId: string; installment: string; /** Percent a year on what is left; 0 when the installments already hold the interest. */ rate: string; /** Percent the lender takes for paying early. */ earlyFee: string; /** The first payment this plan covers. */ startsOn: string }
export interface Lease { assetId: string; rent: string; every: 1 | 3 | 6 | 12; /** Percent added each year. */ increase: string; startsOn: string; endsOn: string | null; createdOn: string }
export interface Reminder { id: string; title: string; onDate: string; every: 0 | 1 | 3 | 6 | 12; amount: string | null; doneUntil: string | null }
/** Money lent to someone. The amount and the person's name are the asset itself. */
export interface Owed { assetId: string; dueOn: string | null }
export interface Car { assetId: string; licenceOn: string | null; insuranceOn: string | null; servicedOn: string | null; /** Months between two services. */ serviceEvery: number | null }
export interface Schedule { debts: DebtPlan[]; leases: Lease[]; reminders: Reminder[]; owed?: Owed[]; cars?: Car[]; plans?: Plan[] }
export const CAR_DATES = { licence: ['رخصة', 'licence'], insurance: ['تأمين', 'insurance'], service: ['صيانة', 'service'] } as const satisfies Record<string, Pair>;
export type CarDate = keyof typeof CAR_DATES;
/** The next day each paper or service of a car needs something. */
export const carDates = (c: Car): { what: CarDate; date: string }[] => ([['licence', c.licenceOn], ['insurance', c.insuranceOn], ['service', c.servicedOn && c.serviceEvery ? addMonths(c.servicedOn, c.serviceEvery) : null]] as const).flatMap(([what, date]) => (date ? [{ what, date }] : [])).sort((a, b) => a.date.localeCompare(b.date));
export const REPEATS: [number, Pair][] = [[0, ['مرة واحدة', 'Once']], [1, ['كل شهر', 'Every month']], [3, ['كل 3 شهور', 'Every 3 months']], [6, ['كل 6 شهور', 'Every 6 months']], [12, ['كل سنة', 'Every year']]];

const ZERO = new D(0), live = (p: Portfolio) => p.transactions.filter(x => !x.deletedAt), cents = (x: D) => x.toDecimalPlaces(2);
/** A payment made up to two weeks before its day counts for that day. */
const EARLY = 14;
const covers = (paid: string[], due: string, next: string) => paid.some(d => d >= shiftDay(due, -EARLY) && d < shiftDay(next, -EARLY));

export interface Row { date: string; pay: D; interest: D; principal: D; left: D }
/** Every payment until nothing is left. Null when the installment does not even cover the interest. */
export function payoff(balance: D, rate: D | string | number, installment: D | string | number, dates: (i: number) => string, extra: D | string | number = 0): Row[] | null {
  const out: Row[] = [], monthly = new D(rate).div(1200), each = new D(installment).plus(extra); let left = balance;
  for (let i = 0; left.gt(0) && i < 720; i++) {
    const interest = cents(left.times(monthly)), full = left.plus(interest), pay = full.lt(each) ? full : each;
    if (pay.lte(interest)) return null;
    left = full.minus(pay); out.push({ date: dates(i), pay, interest, principal: pay.minus(interest), left });
  }
  return left.gt(0) ? null : out;
}
export interface DebtState { balance: D; /** Days that came and have no payment recorded. */ late: string[]; next: string | null; rows: Row[] | null; interest: D; endsOn: string | null }
export function debtState(d: DebtPlan, p: Portfolio, balance: D, today: string): DebtState {
  const paid = live(p).filter((x: Tx) => x.type === 'repay' && x.liabilityId === d.liabilityId).map(x => x.date), on = (i: number) => addMonths(d.startsOn, i), late: string[] = [], since = live(p).filter(x => x.type === 'borrow' && x.liabilityId === d.liabilityId).map(x => x.date).sort()[0] ?? ''; let i = 0;
  if (!balance.gt(0)) return { balance: ZERO, late, next: null, rows: [], interest: ZERO, endsOn: null };
  // What was owed on the day the debt was written down already counts the installments before it.
  while (on(i) < since && i < 1200) i++;
  for (; on(i) <= today && i < 1200; i++) if (!covers(paid, on(i), on(i + 1))) late.push(on(i));
  if (covers(paid, on(i), on(i + 1))) i++;
  const from = i, due = (k: number) => (k < late.length ? late[k]! : on(from + k - late.length)), rows = payoff(balance, d.rate, d.installment, due);
  return { balance, late: rows ? late.slice(0, rows.length) : late, next: due(late.length), rows, interest: rows?.reduce((s, r) => s.plus(r.interest), ZERO) ?? ZERO, endsOn: rows?.at(-1)?.date ?? null };
}
export interface Early { months: number; endsOn: string; /** Interest that is no longer paid, less the lender's fee. Below zero when the fee costs more. */ saved: D }
/** What paying more every month, or a sum today, changes. */
export function payEarly(d: DebtPlan, s: DebtState, monthly: D | string | number, once: D | string | number): Early | null {
  if (!s.rows?.length) return null;
  const sum = D.min(once, s.balance), left = s.balance.minus(sum), rows = payoff(left, d.rate, d.installment, i => s.rows![Math.min(i, s.rows!.length - 1)]!.date, monthly);
  if (!rows) return null;
  const interest = rows.reduce((x, r) => x.plus(r.interest), ZERO), fee = cents(sum.times(d.earlyFee).div(100));
  return { months: s.rows.length - rows.length, endsOn: rows.at(-1)?.date ?? s.rows[0]!.date, saved: s.interest.minus(interest).minus(fee) };
}

/** What the rent is on its n-th day, with each yearly increase added to the last. */
export const rentOn = (l: Lease, n: number) => cents(new D(l.rent).times(new D(l.increase).div(100).plus(1).pow(Math.floor((n * l.every) / 12))));
export interface RentState { late: { date: string; amount: D }[]; next: { date: string; amount: D } | null; /** Rent for the coming twelve months. */ year: D }
export function rentState(l: Lease, p: Portfolio, today: string): RentState {
  const got = live(p).filter(x => x.type === 'dividend' && x.assetId === l.assetId).map(x => x.date), on = (i: number) => addMonths(l.startsOn, i * l.every), late: RentState['late'] = [], until = shiftDay(today, 365); let next: RentState['next'] = null, year = ZERO;
  for (let i = 0; i < 1200 && on(i) <= until && (!l.endsOn || on(i) < l.endsOn); i++) {
    const date = on(i), amount = rentOn(l, i), done = covers(got, date, on(i + 1));
    if (date > today) { year = year.plus(amount); if (!done) next ??= { date, amount }; } else if (date >= l.createdOn && !done) late.push({ date, amount });
  }
  return { late, next, year };
}

/** The day of a reminder that still waits, if one has come, and the ones after it. */
export function reminderDays(r: Reminder, today: string, until: string): { due: string | null; coming: string[] } {
  if (!r.every) { const open = !r.doneUntil || r.doneUntil < r.onDate; return { due: open && r.onDate <= today ? r.onDate : null, coming: open && r.onDate > today && r.onDate <= until ? [r.onDate] : [] }; }
  let due: string | null = null; const coming: string[] = [];
  for (let i = 0; i < 1200; i++) { const d = addMonths(r.onDate, i * r.every); if (d > until) break; if (r.doneUntil && d <= r.doneUntil) continue; if (d <= today) due = d; else coming.push(d); }
  return { due, coming };
}

export type Kind = 'interest' | 'matures' | 'circle' | 'turn' | 'debt' | 'rent' | 'own' | 'owed' | 'car' | 'plan';
export interface Event { key: string; kind: Kind; date: string; title: Pair; amount: D | null; currency: Currency; /** 1 for money coming in, −1 for money going out. */ way: 1 | -1 | 0; /** Its day has come and nobody recorded it. */ late: boolean; href: string; record: string | null; own?: string }
const link = (x: Record<string, string>) => `/transactions/new?${new URLSearchParams(x)}`;
export const recordRent = (id: string, x: { date: string; amount: D }) => link({ type: 'dividend', asset: id, amount: x.amount.toFixed(), date: x.date });
export const recordDebt = (id: string, r: Row) => link({ type: 'repay', debt: id, amount: r.principal.toFixed(), ...(r.interest.gt(0) ? { fee: r.interest.toFixed() } : {}), date: r.date });

/** What is still held of an asset, from its own transactions. */
const heldOf = (p: Portfolio, id: string) => live(p).filter(x => x.assetId === id).reduce((n, x) => (x.type === 'open' || x.type === 'buy' ? n.plus(x.quantity!) : x.type === 'sell' ? n.minus(x.quantity!) : n), ZERO);

/** Everything with a date from today to `until`, and before it whatever still waits to be recorded. */
export function events(s: Schedule, plans: Plans, p: Portfolio, balances: (id: string) => D, today: string, until: string): Event[] {
  const out: Event[] = [], asset = (id: string) => p.assets.find(a => a.id === id), add = (e: Omit<Event, 'key'>) => { if (e.date <= until) out.push({ ...e, key: `${e.kind}-${e.own ?? e.href}-${e.date}` }); };
  for (const c of plans.certificates) {
    const a = asset(c.assetId), st = certificateState(c, p, today); if (!a || st.cashed || !st.principal.gt(0)) continue;
    const base = { currency: a.currency, way: 1 as const, href: `/assets/${a.id}` };
    for (const d of st.waiting) add({ ...base, kind: 'interest', date: d.date, amount: d.amount, late: true, title: [`عائد ${a.name}`, `${a.name} interest`], record: recordInterest(a.id, d) });
    for (const d of payouts(c, st.principal)) if (d.date > today) add({ ...base, kind: 'interest', date: d.date, amount: d.amount, late: false, title: [`عائد ${a.name}`, `${a.name} interest`], record: null });
    add({ ...base, kind: 'matures', date: c.endsOn, amount: st.principal, late: c.endsOn <= today, title: [`${a.name} بتخلص`, `${a.name} matures`], record: c.endsOn <= today ? cashIn(a.id, st.principal, c.endsOn) : null });
  }
  for (const c of plans.circles) {
    const a = asset(c.assetId), st = circleState(c, p, today); if (!a) continue; const base = { currency: 'EGP' as const, href: `/assets/${a.id}` };
    for (let n = st.paid + 1; n <= c.members; n++) { const date = payDay(c, n), late = date <= today; add({ ...base, kind: 'circle', date, amount: new D(c.installment), way: -1, late, title: [`قسط ${a.name}`, `${a.name} payment`], record: late ? base.href : null }); }
    if (!st.received) add({ ...base, kind: 'turn', date: st.receivesOn, amount: st.sum, way: 1, late: st.receivesOn <= today, title: [`دورك في ${a.name}`, `Your turn in ${a.name}`], record: st.receivesOn <= today ? base.href : null });
  }
  for (const d of s.debts) {
    const l = p.liabilities.find(x => x.id === d.liabilityId); if (!l) continue;
    const st = debtState(d, p, balances(l.id), today);
    (st.rows ?? []).forEach((r, i) => { const late = i < st.late.length; add({ kind: 'debt', date: r.date, amount: r.pay, currency: l.currency, way: -1, late, title: [`قسط ${l.name}`, `${l.name} installment`], href: `/debts/${l.id}`, record: late ? recordDebt(l.id, r) : null }); });
  }
  for (const l of s.leases) {
    const a = asset(l.assetId); if (!a) continue; const st = rentState(l, p, today), base = { kind: 'rent' as const, currency: 'EGP' as const, way: 1 as const, title: [`إيجار ${a.name}`, `${a.name} rent`] as Pair, href: '/property' };
    for (const x of st.late) add({ ...base, date: x.date, amount: x.amount, late: true, record: recordRent(a.id, x) });
    if (st.next) for (let i = 0; i < 1200; i++) { const date = addMonths(l.startsOn, i * l.every); if (date > until || (l.endsOn && date >= l.endsOn)) break; if (date >= st.next.date) add({ ...base, date, amount: rentOn(l, i), late: false, record: null }); }
  }
  for (const o of s.owed ?? []) {
    const a = asset(o.assetId); if (!a || !o.dueOn) continue; const left = heldOf(p, a.id);
    if (left.gt(0)) add({ kind: 'owed', date: o.dueOn, amount: left, currency: a.currency, way: 1, late: o.dueOn <= today, title: [`فلوسك عند ${a.name}`, `Money from ${a.name}`], href: `/owed/${a.id}`, record: o.dueOn <= today ? `/owed/${a.id}` : null });
  }
  for (const c of s.cars ?? []) {
    const a = asset(c.assetId); if (!a || !heldOf(p, a.id).gt(0)) continue;
    for (const { what, date } of carDates(c)) add({ kind: 'car', date, amount: null, currency: 'EGP', way: 0, late: date <= today, title: [`${CAR_DATES[what][0]} ${a.name}`, `${a.name} ${CAR_DATES[what][1]}`], href: `/cars#${a.id}`, record: null, own: `${a.id}-${what}` });
  }
  for (const x of s.plans ?? []) for (const i of x.items) {
    const left = new D(i.planned).minus(i.paid);
    if (i.dueOn && left.gt(0)) add({ kind: 'plan', date: i.dueOn, amount: left, currency: 'EGP', way: -1, late: i.dueOn <= today, title: [`${i.name} (${x.name})`, `${i.name} (${x.name})`], href: `/plans/${x.id}`, record: null, own: i.id });
  }
  for (const r of s.reminders) { const { due, coming } = reminderDays(r, today, until), base = { kind: 'own' as const, amount: r.amount ? new D(r.amount) : null, currency: 'EGP' as const, way: 0 as const, title: [r.title, r.title] as Pair, href: '/calendar', record: null, own: r.id }; if (due) add({ ...base, date: due, late: true }); for (const date of coming) add({ ...base, date, late: false }); }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}

/** Papers take time to renew, so a car's dates are mentioned two weeks ahead and everything else three days. */
export const AHEAD = 14;
/** What on the calendar needs the person now. Certificates and circles have alerts of their own. */
export function scheduleAlerts(list: Event[], today: string): Alert[] {
  const out: Alert[] = [], soon = shiftDay(today, 3), early = shiftDay(today, AHEAD), seen = new Set<string>();
  for (const e of list) {
    if (!['debt', 'rent', 'own', 'owed', 'car', 'plan'].includes(e.kind) || e.date > (e.kind === 'car' ? early : soon)) continue;
    const who = `${e.kind}-${e.own ?? e.title[1]}-${e.late}`; if (seen.has(who)) continue; seen.add(who);
    const days = Math.round((Date.parse(e.date) - Date.parse(today)) / 864e5);
    out.push({ key: e.key, tone: e.late && e.kind !== 'own' && e.kind !== 'owed' ? 'warning' : 'information', title: e.title, text: e.kind === 'own' ? (days < 1 ? ['ميعاده جه.', 'Its day has come.'] : ['ميعاده قرّب.', 'Coming up.']) : e.late && e.kind === 'car' ? ['ميعادها جه. لو خلصت، حدّث التاريخ.', 'It is due. If it is done, update the date.'] : e.late && e.kind === 'plan' ? ['ميعاده جه. لو دفعته، اكتبه في الخطة.', 'It is due. If you paid it, note it in the plan.'] : e.late && e.kind === 'owed' ? ['ميعاد رجوعها جه.', 'It was due back.'] : e.late ? ['ميعاده جه ولسه ما اتسجلش.', 'It was due and is not recorded yet.'] : days === 1 ? ['ميعاده بكرة.', 'Due tomorrow.'] : [`فاضل عليه ${days} يوم.`, `Due in ${days} days.`], href: e.record ?? (e.kind === 'car' || e.kind === 'plan' || e.kind === 'owed' ? e.href : '/calendar'), action: e.kind === 'car' || e.kind === 'plan' || e.kind === 'owed' ? ['افتحها', 'Open it'] : e.record ? ['سجّله', 'Record it'] : ['افتح الأجندة', 'Open the calendar'] });
  }
  return out;
}

/** A calendar file for the person's phone, with a reminder at nine in the morning the day before. Amounts are left out unless asked for. */
export function calendarFile(list: Event[], lang: Lang, amounts: boolean, now = new Date()): string {
  const t = tr(lang), safe = (s: string) => s.replace(/[\\;,]/g, c => `\\${c}`).replace(/\r?\n/g, ' '), flat = (d: string) => d.replaceAll('-', ''), stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  // Lines longer than 75 bytes have to be folded, without cutting a letter in half.
  const fold = (s: string) => { const out = ['']; let n = 0; for (const c of s) { const b = Buffer.byteLength(c); if (n + b > 73) { out.push(' '); n = 1; } out[out.length - 1] += c; n += b; } return out.join('\r\n'); };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mahfazty//Calendar//EN', 'CALSCALE:GREGORIAN'];
  for (const e of list) { const name = t(e.title) + (amounts && e.amount ? ` (${e.amount.toFixed()} ${e.currency})` : ''); lines.push('BEGIN:VEVENT', `UID:${Buffer.from(e.key).toString('hex')}@mahfazty`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${flat(e.date)}`, `DTEND;VALUE=DATE:${flat(shiftDay(e.date, 1))}`, `SUMMARY:${safe(name)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(name)}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT'); }
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
