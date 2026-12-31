// What an answer is worked out from: the person's records, and which part of them the question is about.
import type { Alert } from '../alerts';
import type { Fmt } from '../format';
import type { Goal } from '../goals';
import { CATEGORY, dateText, shiftDay, type Lang } from '../i18n';
import type { realReturns } from '../inflation';
import { D, type Totals, type Valued } from '../ledger';
import type { Plans } from '../savings';
import type { Market, Portfolio, Snapshot } from '../types';
import type { ZakatRules } from '../zakat';
import type { Ask } from './asks';

export interface Context { portfolio: Portfolio; totals: Totals; market: Market; snapshots: Snapshot[]; plans: Plans; goals: Goal[]; rules: ZakatRules; alerts: Alert[]; today: string; lang: Lang; f: Fmt; /** Worked out only when asked for. */ real?: { r: ReturnType<typeof realReturns>; until: string } | null }
export interface Answer { title: string; big?: string; tone?: 'up' | 'down'; rows: [string, string][]; note?: string; href: string }

const plain = (s: string) => s.normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (s: string) => plain(s).split(' ').map(w => w.replace(/^(وال|بال|لل|ال)(?=.{2})/, '')).filter(w => w.length > 1);
/** Holdings whose name shares the most words with what the person wrote. */
export function named(list: Valued[], name: string): Valued[] {
  const want = words(name), scored = list.map(h => ({ h, n: words(h.asset.name).filter(w => want.some(x => x === w || (x.length > 3 && w.length > 3 && (x.startsWith(w) || w.startsWith(x))))).length })), top = Math.max(0, ...scored.map(s => s.n));
  return top ? scored.filter(s => s.n === top).map(s => s.h) : [];
}

/** The records, narrowed to what was asked about, with the words and dates every topic needs. */
export type Scope = Context & ReturnType<typeof narrow>;
/** Works out one topic. */
export type Answerer = (s: Scope) => Answer;
export const scopeOf = (ask: Ask, c: Context): Scope => ({ ...c, ...narrow(ask, c) });

function narrow(ask: Ask, { f, totals, today, lang }: Context) {
  const { t } = f, found = ask.asset ? named(totals.holdings, ask.asset) : [], ofKind = ask.kind ? totals.holdings.filter(h => h.asset.category === ask.kind) : totals.holdings;
  return {
    ask, t, found, unit: ` ${f.unit}`,
    held: totals.holdings.filter(h => h.position.quantity.gt(0)),
    /** The holdings the question is about. */
    pool: found.length ? found : ofKind,
    about: found.length === 1 ? found[0]!.asset.name : ask.kind && !found.length ? t(CATEGORY[ask.kind]) : t(['أصولك', 'your assets']),
    unknown: ask.asset && !found.length ? t([`مالقيناش أصل اسمه «${ask.asset}»، فده عن ${ask.kind ? CATEGORY[ask.kind][0] : 'كل أصولك'}.`, `No asset is called “${ask.asset}”, so this covers ${ask.kind ? CATEGORY[ask.kind][1].toLowerCase() : 'all your assets'}.`]) : undefined,
    from: { day: shiftDay(today, -1), week: shiftDay(today, -7), month: shiftDay(today, -30), year: shiftDay(today, -365), all: '0000-01-01' },
    day: (d: string) => dateText(d, lang),
    tone: (x: D) => (x.gt(0) ? 'up' as const : x.lt(0) ? 'down' as const : undefined),
    sum: (list: Valued[]) => list.reduce((s, h) => s.plus(h.value ?? 0), new D(0)),
  };
}
