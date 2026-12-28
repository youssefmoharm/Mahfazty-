import 'server-only';
import { shiftDay, today } from '@/lib/i18n';
import { FIRST_DAY } from '@/lib/types';
import { pricesOf } from '../day-prices';
import { asJob } from '../db';
import { missingDays, noteGap } from '../store/market';

/**
 * Fetches real past prices for the charts, newest day first: back to the earliest purchase anyone recorded, and a year at least.
 * A day nobody published is tried a few times and then left empty.
 */
export async function fillDays(limit = 60): Promise<{ filled: number; missing: number }> {
  const now = today(), queue = await asJob(q => missingDays(q, { first: FIRST_DAY, atLeast: shiftDay(now, -366), last: shiftDay(now, -1), limit }));
  let filled = 0;
  const missed: string[] = [], down = () => !filled && missed.length >= 6;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let d = queue.shift(); d && !down(); d = queue.shift()) await pricesOf(d) ? filled++ : missed.push(d);
  }));
  // Nothing answered at all: the source is down, which says nothing about these days.
  if (!down()) for (const d of missed) await asJob(q => noteGap(q, d));
  return { filled, missing: missed.length };
}
