// What the assistant can answer. Every figure is worked out here, from the person's own records, whether a ready question
// or the model asked for it. No database or network code in this folder.
import type { Ask, Topic } from './asks';
import { scopeOf, type Answer, type Answerer, type Context } from './scope';
import { netWorth, change, holdings, split, profit, income } from './topics/wealth';
import { price, whatIf, inflation } from './topics/market';
import { debts, transactions } from './topics/records';
import { zakat, goals, savings, alerts } from './topics/dates';

export { PERIODS, READY, TOPICS, readAsks, type Ask, type Topic } from './asks';
export { named, type Answer, type Context } from './scope';

/** One entry for each topic. A new topic is added here and in TOPICS, and the others stay as they are. */
const ANSWERS: Record<Topic, Answerer> = {
  net_worth: netWorth, change, holdings, split, profit, income,
  price, what_if: whatIf, inflation,
  debts, transactions,
  zakat, goals, savings, alerts,
};
export const answer = (ask: Ask, c: Context): Answer => ANSWERS[ask.topic](scopeOf(ask, c));
