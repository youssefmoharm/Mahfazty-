// Savings challenges: a small amount every week, and a streak. Ticking a week is a note to oneself and never moves money.
import { D } from './ledger';
import { shiftDay } from './i18n';

export interface Challenge { id: string; name: string; amount: string; /** One more step each week: 10, 20, 30… */ grows: boolean; weeks: number; startsOn: string; done: number[] }
export const weekAmount = (c: Pick<Challenge, 'amount' | 'grows'>, n: number) => new D(c.amount).times(c.grows ? n : 1);
export const goalOf = (c: Pick<Challenge, 'amount' | 'grows' | 'weeks'>) => new D(c.amount).times(c.grows ? (c.weeks * (c.weeks + 1)) / 2 : c.weeks);
export const weekStart = (c: Pick<Challenge, 'startsOn'>, n: number) => shiftDay(c.startsOn, (n - 1) * 7);
export interface ChallengeState { /** The week today falls in: 0 before the start, and one past the last week after the end. */ now: number; saved: D; goal: D; streak: number; best: number; missed: number[]; finished: boolean; over: boolean }
export function challengeState(c: Challenge, today: string): ChallengeState {
  const done = new Set(c.done), days = Math.floor((Date.parse(today) - Date.parse(c.startsOn)) / 864e5), now = days < 0 ? 0 : Math.min(c.weeks + 1, Math.floor(days / 7) + 1);
  // This week still has time left, so it only counts once it is done.
  let streak = 0; for (let n = done.has(now) || now > c.weeks ? Math.min(now, c.weeks) : now - 1; n >= 1 && done.has(n); n--) streak++;
  let best = 0, run = 0; for (let n = 1; n <= c.weeks; n++) { run = done.has(n) ? run + 1 : 0; best = Math.max(best, run); }
  return { now, streak, best, goal: goalOf(c), saved: [...done].reduce((s, n) => s.plus(weekAmount(c, n)), new D(0)), missed: Array.from({ length: Math.min(Math.max(now - 1, 0), c.weeks) }, (_, i) => i + 1).filter(n => !done.has(n)), finished: done.size >= c.weeks, over: now > c.weeks };
}
