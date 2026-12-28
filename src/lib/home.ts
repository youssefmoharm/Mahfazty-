// Which cards the home page shows and in what order. The net worth panel, with its chart, always comes first and is not one of them.
import type { Pair } from './i18n';

export const CARDS = {
  next: { name: ['خطوتك الجاية', 'Your next step'], text: ['بتختفي لوحدها لما تخلص الخطوات', 'Goes away by itself once the steps are done'], wide: false, on: true },
  week: { name: ['ملخص الأسبوع', 'Weekly summary'], text: ['إيه اللي اتغير وليه، في كام جملة', 'What changed and why, in a few sentences'], wide: true, on: true },
  alerts: { name: ['التنبيهات', 'Alerts'], text: ['اللي محتاج منك حاجة', 'What needs something from you'], wide: false, on: true },
  health: { name: ['كشف على فلوسك', 'Money check-up'], text: ['درجتك، والخطوة الجاية', 'Your score, and the next step'], wide: false, on: true },
  split: { name: ['توزيع أصولك', 'What you own'], text: ['كل نوع بكام من الإجمالي', 'How much of the total each kind is'], wide: false, on: true },
  profit: { name: ['كسبان ولا خسران؟', 'Up or down?'], text: ['مكسبك وخسارتك يوم بيوم', 'Your gain and loss, day by day'], wide: true, on: false },
  gains: { name: ['المكسب والخسارة', 'Gains and losses'], text: ['من اللي معاك واللي بعته', 'On what you hold and what you sold'], wide: false, on: false },
  recent: { name: ['آخر المعاملات', 'Recent transactions'], text: ['آخر 4 حاجات سجلتها', 'The last 4 things you recorded'], wide: true, on: true },
  prices: { name: ['أسعار النهارده', 'Today’s prices'], text: ['الدهب والدولار واليورو', 'Gold, the dollar and the euro'], wide: false, on: false },
  goals: { name: ['الأهداف', 'Goals'], text: ['وصلت لفين في كل هدف', 'How close you are to each goal'], wide: false, on: false },
  soon: { name: ['فلوس جاية قريب', 'Money coming up'], text: ['أقرب 4 مواعيد في التقويم', 'The next 4 dates in the calendar'], wide: false, on: false },
} as const satisfies Record<string, { name: Pair; text: Pair; wide: boolean; on: boolean }>;
export type CardKey = keyof typeof CARDS;
export interface Slot { key: CardKey; on: boolean }
const ALL = Object.keys(CARDS) as CardKey[];
export const START: Slot[] = ALL.map(key => ({ key, on: CARDS[key].on }));

/** Reads a stored or submitted arrangement. Unknown and repeated cards are dropped, and cards added to the app since then come last. */
export function readHome(x: unknown): Slot[] {
  const h = x && typeof x === 'object' ? (x as { order?: unknown; off?: unknown }) : {}, list = (v: unknown) => (Array.isArray(v) ? v.filter((k): k is CardKey => ALL.includes(k as CardKey)) : []);
  const order = [...new Set(list(h.order))], off = list(h.off);
  return order.length ? [...order.map(key => ({ key, on: !off.includes(key) })), ...START.filter(s => !order.includes(s.key))] : START;
}
export const writeHome = (slots: Slot[]) => ({ order: slots.map(s => s.key), off: slots.filter(s => !s.on).map(s => s.key) });

/** Two columns on a computer. Each card keeps its place in the whole order, which is the order a phone shows. */
export function columns(slots: Slot[]): { key: CardKey; at: number }[][] {
  const shown = slots.filter(s => s.on).map((s, at) => ({ key: s.key, at })), wide = shown.filter(s => CARDS[s.key].wide), side = shown.filter(s => !CARDS[s.key].wide);
  // With only one kind of card left, half of them move over so no column stands empty.
  return wide.length && side.length ? [wide, side] : [shown.filter((_, i) => i % 2 === 0), shown.filter((_, i) => i % 2 === 1)];
}
