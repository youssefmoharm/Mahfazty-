// What can be asked, the ready questions, and how the model's requests are read.
import type { Pair } from '../i18n';
import { CATEGORIES, TX_TYPES, type Category, type MarketSymbol, type TxType } from '../types';

export const TOPICS = ['net_worth', 'change', 'holdings', 'split', 'profit', 'price', 'debts', 'income', 'transactions', 'zakat', 'goals', 'savings', 'what_if', 'alerts', 'inflation'] as const;
export type Topic = (typeof TOPICS)[number];
export const PERIODS = ['day', 'week', 'month', 'year', 'all'] as const;
export interface Ask { topic: Topic; period?: (typeof PERIODS)[number]; kind?: Category; asset?: string; symbol?: MarketSymbol; karat?: number; percent?: number; order?: 'best' | 'worst'; type?: TxType }

/** Ready questions work without any model. */
export const READY: [string, Pair, Ask][] = [
  ['worth', ['صافي ثروتي كام؟', 'What is my net worth?'], { topic: 'net_worth' }], ['month', ['إيه اللي اتغير آخر شهر؟', 'What changed in the past month?'], { topic: 'change', period: 'month' }],
  ['best', ['أكتر حاجة كسبت فيها؟', 'What gained the most?'], { topic: 'profit', order: 'best' }], ['worst', ['أكتر حاجة خسرت فيها؟', 'What lost the most?'], { topic: 'profit', order: 'worst' }],
  ['split', ['أصولي متوزعة إزاي؟', 'How are my assets split?'], { topic: 'split' }], ['gold', ['جرام الدهب بكام؟', 'What is a gram of gold?'], { topic: 'price', symbol: 'gold' }], ['usd', ['الدولار بكام؟', 'What is the dollar at?'], { topic: 'price', symbol: 'USD' }],
  ['debts', ['عليّا كام؟', 'How much do I owe?'], { topic: 'debts' }], ['zakat', ['عليّا زكاة كام؟', 'How much zakat is due?'], { topic: 'zakat' }], ['goals', ['وصلت لفين في أهدافي؟', 'How are my goals going?'], { topic: 'goals' }],
  ['gold10', ['لو الدهب زاد 10%؟', 'What if gold rises 10%?'], { topic: 'what_if', kind: 'gold', percent: 10 }], ['next', ['إيه الأقساط والعوائد الجاية؟', 'Which payments are coming?'], { topic: 'savings' }],
];

const has = <T extends string>(list: readonly T[], x: unknown): x is T => typeof x === 'string' && (list as readonly string[]).includes(x);
const SYMBOLS = ['gold', 'silver', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD'] as const;
/** Reads what the model asked for. Anything outside the list is dropped, so a strange request can do no more than answer the wrong question. */
export function readAsks(raw: unknown): Ask[] {
  return (Array.isArray(raw) ? raw : []).slice(0, 4).flatMap((x: Record<string, unknown>): Ask[] => {
    if (!x || !has(TOPICS, x.topic)) return [];
    const percent = typeof x.percent === 'number' && Number.isFinite(x.percent) && x.percent >= -100 && x.percent <= 1000 ? x.percent : undefined;
    // Change over time is kept for the whole portfolio only; about one asset the question is what it gained or lost.
    return [{ topic: x.topic === 'change' && (x.asset || x.kind) ? 'profit' : x.topic, ...(has(PERIODS, x.period) ? { period: x.period } : {}), ...(has(CATEGORIES, x.kind) ? { kind: x.kind } : {}), ...(typeof x.asset === 'string' && x.asset.trim() ? { asset: x.asset.trim().slice(0, 60) } : {}), ...(has(SYMBOLS, x.symbol) ? { symbol: x.symbol } : {}),
      ...([18, 21, 22, 24].includes(x.karat as number) ? { karat: x.karat as number } : {}), ...(percent ? { percent } : {}), ...(x.order === 'best' || x.order === 'worst' ? { order: x.order } : {}), ...(has(TX_TYPES, x.type) ? { type: x.type } : {}) }];
  });
}
