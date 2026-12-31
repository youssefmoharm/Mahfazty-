import 'server-only';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import type { Errors, Values } from '@/lib/entry';
import { tr, type Lang } from '@/lib/i18n';
import type { Market, Portfolio } from '@/lib/types';
import { requirePerson } from './auth';
import { asPerson, type Query } from './db';
import { fillDays } from './prices';
import { loadMarket } from './store/market';
import { loadPortfolio } from './store/portfolio';

export type Result = { ok: true; id: string } | { ok: false; errors: Errors };
export const refuse = (lang: Lang, ar: string, en: string): Result => ({ ok: false, errors: { form: tr(lang)([ar, en]) } });
/** The most transactions one person can have, and what someone is told when they get there. */
export const LIMIT = 5000;
export const isFull = (p: Portfolio, more = 1) => p.transactions.length + more > LIMIT;
export const full = (lang: Lang) => refuse(lang, 'وصلت لأقصى عدد معاملات.', 'You have reached the maximum number of transactions.');

/** Reads what the browser sent as plain short text, whatever it claims to be. */
export function clean(v: unknown): Values {
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(Object.entries(v).slice(0, 40).filter((e): e is [string, string] => typeof e[1] === 'string').map(([k, s]) => [k, s.slice(0, 300)]));
}

/** Runs one change at a time for each person, so two tabs can never spend the same money twice. */
export type Change = { q: Query; userId: string; lang: Lang; portfolio: Portfolio; market: Market };
export async function change(work: (c: Change) => Promise<Result>): Promise<Result> {
  const { id, profile } = await requirePerson(); return changeOf(id, profile.lang, work);
}
/** The same for someone the server already knows, such as a linked Telegram chat. Never pass an id that came from a browser. */
export async function changeOf(userId: string, lang: Lang, work: (c: Change) => Promise<Result>): Promise<Result> {
  try {
    const r = await asPerson(userId, async q => {
      await q('select pg_advisory_xact_lock(hashtextextended($1, 0))', [userId]);
      return work({ q, userId, lang, portfolio: await loadPortfolio(q, userId), market: await loadMarket(q) });
    });
    // An older purchase date needs older prices for its chart.
    if (r.ok) { revalidatePath('/', 'layout'); after(() => fillDays().catch(e => console.error('Past prices were not filled', e instanceof Error ? e.message : e))); }
    return r;
  } catch (e) {
    console.error('A change was not saved', e instanceof Error ? e.message : e);
    return refuse(lang, 'ماقدرناش نحفظ، ومفيش حاجة اتغيرت. جرّب تاني.', 'This could not be saved, and nothing changed. Try again.');
  }
}
