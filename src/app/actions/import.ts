'use server';
import { isId } from '@/lib/entry';
import { today, tr } from '@/lib/i18n';
import { MOST, prepareRow } from '@/lib/import';
import type { DayPrices } from '@/lib/types';
import { requirePerson } from '@/server/auth';
import { change, clean, full, isFull, refuse, type Result } from '@/server/change';
import { pricesOf } from '@/server/day-prices';
import { reload } from '@/server/form';
import { addImport, hasImport, importedAssets, removeImport } from '@/server/store/imports';
import { addAsset, addTx, clearAsset } from '@/server/store/portfolio';

const DAYS = 60;
/** Gold and silver prices on the purchase dates, as far as they can be found in a few seconds. A date without one is saved without a split. */
async function daysOf(dates: string[]) {
  const found = new Map<string, DayPrices | null>(), queue = [...new Set(dates)].slice(0, DAYS), late = Date.now() + 12000;
  await Promise.all(Array.from({ length: 6 }, async () => { for (let d = queue.pop(); d && Date.now() < late; d = queue.pop()) found.set(d, await pricesOf(d).catch(() => null)); }));
  return found;
}

/** Saves every row or none of them. */
export async function importAssets(id: unknown, rows: unknown): Promise<Result> {
  const { profile } = await requirePerson(), t = tr(profile.lang);
  if (!isId(id) || !Array.isArray(rows)) return reload(profile.lang);
  if (!rows.length || rows.length > MOST) return refuse(profile.lang, `اختار من أصل واحد لـ ${MOST} أصل.`, `Choose from 1 to ${MOST} assets.`);
  const list = rows.map((r: { values?: unknown; asset?: unknown; tx?: unknown } | null) => ({ v: clean(r?.values), asset: r?.asset, tx: r?.tx }));
  const days = await daysOf(list.filter(r => r.v.category === 'gold' || r.v.category === 'silver').map(r => r.v.acquiredOn ?? '').filter(Boolean));
  return change(async ({ q, userId, lang, portfolio, market }) => {
    // A second tap on Save arrives with the same id and changes nothing.
    if (await hasImport(q, id)) return { ok: true, id };
    if (isFull(portfolio, list.length)) return full(lang);
    const saved: string[] = [];
    for (const [i, r] of list.entries()) {
      if (!isId(r.asset) || !isId(r.tx)) return reload(lang);
      const p = prepareRow(r.v, { asset: r.asset, tx: r.tx }, { market, today: today(), lang, day: days.get(r.v.acquiredOn ?? '') ?? null });
      if (Object.keys(p.errors).length || !p.asset || !p.tx) return { ok: false, errors: { form: t([`مفيش حاجة اتحفظت. السطر ${i + 1} من اللي اخترتهم: ${Object.values(p.errors)[0] ?? '—'}`, `Nothing was saved. Row ${i + 1} of those you chose: ${Object.values(p.errors)[0] ?? '—'}`]) } };
      await addAsset(q, userId, p.asset); await addTx(q, userId, p.tx); saved.push(p.asset.id);
    }
    await addImport(q, userId, id, saved);
    return { ok: true, id };
  });
}

/** Takes back one import. Assets added any other way are not touched. */
export async function undoImport(id: unknown): Promise<Result> {
  return change(async ({ q, userId, lang }) => {
    if (!isId(id)) return reload(lang);
    const added = await importedAssets(q, userId, id);
    if (added) { for (const a of added) await clearAsset(q, a); await removeImport(q, userId, id); }
    return { ok: true, id };
  });
}
