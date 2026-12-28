// What a week did to someone's wealth, and why, said in plain sentences. Works from two daily records. No screen code here.
import type { Fmt } from './format';
import { CATEGORY, dateText, shiftDay, type Pair } from './i18n';
import { D, snapshotNear } from './ledger';
import { CATEGORIES, type Category, type MarketSymbol, type Portfolio, type Snapshot } from './types';

export interface Mover { category: Category; gain: D; /** The part that was money received, such as interest or rent. */ income: D }
export interface Week { from: Snapshot; to: Snapshot; total: D; percent: D | null; added: D; rest: D; movers: Mover[]; /** Shorter than a week, because the records are younger than that. */ young: boolean }

export function weekBetween(from: Snapshot, to: Snapshot): Week {
  const start = new D(from.netWorth), total = new D(to.netWorth).minus(start), added = new D(to.contributed).minus(from.contributed);
  const known = Object.keys(from.categories).length > 0;
  const movers = !known ? [] : CATEGORIES.flatMap((category): Mover[] => {
    const a = from.categories[category], b = to.categories[category], by = (k: 'value' | 'put' | 'income') => new D(b?.[k] ?? 0).minus(a?.[k] ?? 0);
    if (!a && !b) return [];
    const income = by('income'), gain = by('value').minus(by('put')).plus(income);
    return gain.abs().lt(1) ? [] : [{ category, gain, income }];
  }).sort((x, y) => y.gain.abs().cmp(x.gain.abs()));
  return { from, to, total, percent: start.gt(0) ? total.div(start).times(100) : null, added, rest: total.minus(added), movers, young: Date.parse(to.date) - Date.parse(from.date) < 5 * 864e5 };
}
/** This week and the ones before it, newest first. Days that left a holding out are not compared. */
export function weeks(days: Snapshot[], now: Snapshot, count = 8): Week[] {
  if (now.missing.length) return [];
  const whole = days.filter(s => !s.missing.length && s.date < now.date), out: Week[] = [];
  for (let to = now; out.length < count;) {
    const from: Snapshot | null = snapshotNear(whole, shiftDay(to.date, -7), 2) ?? (out.length ? null : whole.find(s => s.date < to.date) ?? null);
    if (!from) break;
    out.push(weekBetween(from, to)); to = from;
  }
  return out;
}

const SYMBOL: Partial<Record<Category, MarketSymbol>> = { gold: 'gold', silver: 'silver' };
const PRICED: Partial<Record<MarketSymbol, Pair>> = { gold: ['جرام الدهب عيار 24', 'a gram of 24K gold'], silver: ['جرام الفضة', 'a gram of silver'], USD: ['الدولار', 'the US dollar'], EUR: ['اليورو', 'the euro'], GBP: ['الإسترليني', 'the pound sterling'], SAR: ['الريال السعودي', 'the Saudi riyal'], AED: ['الدرهم الإماراتي', 'the UAE dirham'], KWD: ['الدينار الكويتي', 'the Kuwaiti dinar'] };
/** Keeps a number together and the right way round inside an Arabic sentence. */
const iso = (s: string) => `\u2066${s}\u2069`;

/** The currency behind a change in cash or savings: the one held, or null when there are several to choose from. */
export function heldCurrency(p: Portfolio, category: Category): MarketSymbol | null {
  const all = [...new Set(p.assets.filter(a => a.category === category && a.currency !== 'EGP').map(a => a.currency))];
  return all.length === 1 ? (all[0] as MarketSymbol) : null;
}
function reason(m: Mover, w: Week, p: Portfolio, f: Fmt): Pair {
  if (m.income.gt(0) && m.income.gte(m.gain.abs().div(2))) return [' من أرباح أو عوائد استلمتها', ', from income you received'];
  const s = SYMBOL[m.category] ?? (m.category === 'cash' || m.category === 'savings' || m.category === 'lent' ? heldCurrency(p, m.category) : null), a = s && w.from.prices[s], b = s && w.to.prices[s];
  if (s && a && b) {
    const move = new D(b).div(a).minus(1).times(100);
    // Only a price that moved the same way explains the change.
    if (move.abs().gte(0.05) && move.isNegative() === m.gain.isNegative()) { const n = `${iso(f.price(new D(a).toDecimalPlaces(2)))}`, k = `${iso(f.price(new D(b).toDecimalPlaces(2)))}`, by = iso(`${move.lt(0) ? '−' : '+'}${f.percent(move, 1)}`); return [`، لأن ${PRICED[s]![0]} راح من ${n} لـ ${k} جنيه (${by})`, `, because ${PRICED[s]![1]} went from ${n} to ${k} pounds (${by})`]; }
  }
  return ['stocks', 'funds', 'real_estate', 'other'].includes(m.category) ? ['، بالسعر الجديد اللي كتبته', ', at the new price you entered'] : ['', ''];
}

/** Three to five sentences: how much, how much of it was the person's own money, and what moved the rest. */
export function weekText(w: Week, p: Portfolio, f: Fmt): string[] {
  const { t } = f, money = (x: D) => `${iso(f.whole(x.abs()))} ${f.unit}`, day = (l: 'ar' | 'en') => dateText(w.from.date, l), out: string[] = [], flat = (x: D) => x.abs().lt(1), pc = w.percent && !f.view.hide ? ` (${iso(f.percent(w.percent.abs(), 1))})` : '';
  const end = `${iso(f.whole(new D(w.to.netWorth)))} ${f.unit}`;
  out.push(flat(w.total) ? t([`ثروتك زي ما هي تقريبًا من ${day('ar')}: ${end}.`, `Your net worth is about the same as on ${day('en')}: ${end}.`])
    : w.total.gt(0) ? t([`ثروتك زادت ${money(w.total)}${pc} من ${day('ar')}، وبقت ${end}.`, `Your net worth grew by ${money(w.total)}${pc} since ${day('en')}, to ${end}.`])
    : t([`ثروتك قلّت ${money(w.total)}${pc} من ${day('ar')}، وبقت ${end}.`, `Your net worth fell by ${money(w.total)}${pc} since ${day('en')}, to ${end}.`]));
  const own: Pair | null = flat(w.added) ? null : w.added.gt(0) ? [`أنت أضفت ${money(w.added)}`, `You added ${money(w.added)}`] : [`أنت سحبت ${money(w.added)}`, `You took out ${money(w.added)}`];
  const market: Pair = flat(w.rest) ? ['الأسعار ماغيرتش حاجة تُذكر', 'prices changed almost nothing'] : w.rest.gt(0) ? [`الأسعار والأرباح زوّدت ${money(w.rest)}`, `prices and income added ${money(w.rest)}`] : [`الأسعار والمصاريف نقّصت ${money(w.rest)}`, `prices and costs took away ${money(w.rest)}`];
  if (own) out.push(t([`${own[0]}، و${market[0]}.`, `${own[1]}, and ${market[1]}.`]));
  else if (!flat(w.total)) out.push(t(['ماضفتش ولا سحبت فلوس، فالتغيير كله من الأسعار والأرباح والمصاريف.', 'You added and took out nothing, so all of it came from prices, income and costs.']));
  const up = w.movers.find(m => m.gain.gt(0)), down = w.movers.find(m => m.gain.lt(0));
  for (const m of [up, down].filter(x => !!x).sort((a, b) => b.gain.abs().cmp(a.gain.abs()))) {
    const why = reason(m, w, p, f), [ar, en] = CATEGORY[m.category];
    out.push(m.gain.gt(0) ? t([`أكتر حاجة كسّبتك: ${ar}، بـ ${money(m.gain)}${why[0]}.`, `What gained most: ${en.toLowerCase()}, by ${money(m.gain)}${why[1]}.`]) : t([`أكتر حاجة خسّرتك: ${ar}، بـ ${money(m.gain)}${why[0]}.`, `What lost most: ${en.toLowerCase()}, by ${money(m.gain)}${why[1]}.`]));
  }
  return out;
}
