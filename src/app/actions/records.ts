'use server';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { calculate } from '@/lib/ledger';
import { isId, prepareAsset, prepareTx, problemText, type Errors, type Prepared, type Values } from '@/lib/entry';
import { today, tr, type Lang } from '@/lib/i18n';
import type { DayPrices, Market, Portfolio } from '@/lib/types';
import { requirePerson } from '@/server/auth';
import { asPerson, type Query } from '@/server/db';
import { pricesOf } from '@/server/day-prices';
import { fillDays } from '@/server/prices';
import { addAsset, addTx, changeTx, loadMarket, loadPortfolio } from '@/server/records';

export type Result = { ok: true; id: string } | { ok: false; errors: Errors };
const refuse = (lang: Lang, ar: string, en: string): Result => ({ ok: false, errors: { form: tr(lang)([ar, en]) } });
const LIMIT = 5000;

/** Reads what the browser sent as plain short text, whatever it claims to be. */
function clean(v: unknown): Values {
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(Object.entries(v).slice(0, 40).filter((e): e is [string, string] => typeof e[1] === 'string').map(([k, s]) => [k, s.slice(0, 300)]));
}

/** Runs one change at a time for each person, so two tabs can never spend the same money twice. */
async function change(work: (c: { q: Query; userId: string; lang: Lang; portfolio: Portfolio; market: Market }) => Promise<Result>): Promise<Result> {
  const { id: userId, profile } = await requirePerson();
  try {
    const r = await asPerson(userId, async q => {
      await q('select pg_advisory_xact_lock(hashtextextended($1, 0))', [userId]);
      return work({ q, userId, lang: profile.lang, portfolio: await loadPortfolio(q, userId), market: await loadMarket(q) });
    });
    // An older purchase date needs older prices for its chart.
    if (r.ok) { revalidatePath('/', 'layout'); after(() => fillDays().catch(e => console.error('Past prices were not filled', e instanceof Error ? e.message : e))); }
    return r;
  } catch (e) {
    console.error('A change was not saved', e instanceof Error ? e.message : e);
    return refuse(profile.lang, 'ماقدرناش نحفظ، ومفيش حاجة اتغيرت. جرّب تاني.', 'This could not be saved, and nothing changed. Try again.');
  }
}
const failed = (p: Prepared): Result => ({ ok: false, errors: Object.keys(p.errors).length ? p.errors : { form: '—' } });

/** Prices on a purchase date, for the form to fill in. */
export async function pricesOn(date: unknown): Promise<DayPrices | null> {
  await requirePerson();
  try { return typeof date === 'string' ? await pricesOf(date) : null; } catch (e) { console.error('Past prices could not be read', e instanceof Error ? e.message : e); return null; }
}

export async function saveAsset(values: unknown, assetId: unknown, txId: unknown): Promise<Result> {
  // Looked up again here and before the records are locked: the browser's word for a price is only taken as the person's own.
  const v = clean(values), day = v.acquiredOn ? await pricesOn(v.acquiredOn) : null;
  return change(async ({ q, userId, lang, portfolio, market }) => {
    if (!isId(assetId) || !isId(txId)) return refuse(lang, 'افتح الصفحة من جديد وجرّب تاني.', 'Reload the page and try again.');
    // A second tap on Save arrives with the same id and changes nothing.
    if (portfolio.assets.some(a => a.id === assetId)) return { ok: true, id: assetId };
    if (portfolio.transactions.length >= LIMIT) return refuse(lang, 'وصلت لأقصى عدد معاملات.', 'You have reached the maximum number of transactions.');
    const p = prepareAsset(v, { asset: assetId, tx: txId }, { portfolio, market, today: today(), lang, day });
    if (Object.keys(p.errors).length || !p.asset || !p.tx) return failed(p);
    await addAsset(q, userId, p.asset); await addTx(q, userId, p.tx);
    return { ok: true, id: assetId };
  });
}

export async function saveTx(values: unknown, txId: unknown, liabilityId: unknown, edits: number | null): Promise<Result> {
  const v = clean(values), day = edits !== null && v.acquiredOn ? await pricesOn(v.acquiredOn) : null;
  return change(async ({ q, userId, lang, portfolio, market }) => {
    if (!isId(txId) || !isId(liabilityId)) return refuse(lang, 'افتح الصفحة من جديد وجرّب تاني.', 'Reload the page and try again.');
    const old = portfolio.transactions.find(x => x.id === txId);
    if (edits === null && old) return { ok: true, id: txId };
    if (edits !== null && (!old || old.deletedAt || old.edits !== edits)) return refuse(lang, 'المعاملة دي اتغيرت من مكان تاني. افتحها من جديد عشان تشوف آخر نسخة.', 'This transaction was changed somewhere else. Reopen it to see the latest version.');
    if (!old && portfolio.transactions.length >= LIMIT) return refuse(lang, 'وصلت لأقصى عدد معاملات.', 'You have reached the maximum number of transactions.');
    const p = prepareTx(v, { tx: txId, liability: liabilityId }, { portfolio, market, today: today(), lang, day }, old);
    if (Object.keys(p.errors).length || !p.tx) return failed(p);
    if (p.liability) {
      if (old) await q('update app.liabilities set name = $1 where id = $2 and user_id = $3', [p.liability.name, p.liability.id, userId]);
      else await q('insert into app.liabilities (id, user_id, name, currency) values ($1, $2, $3, $4)', [p.liability.id, userId, p.liability.name, p.liability.currency]);
    }
    if (p.asset) await q('update app.assets set acquired_on = $1 where id = $2 and user_id = $3', [p.asset.acquiredOn, p.asset.id, userId]);
    if (old) await changeTx(q, userId, p.tx); else await addTx(q, userId, p.tx);
    if (p.tx.type === 'value') await q("update app.assets set price_mode = 'manual' where id = $1 and user_id = $2", [p.tx.assetId, userId]);
    return { ok: true, id: txId };
  });
}

/** Deleting hides a transaction from the totals and keeps it in the history, so it can come back. */
export async function setDeleted(txId: unknown, deleted: boolean): Promise<Result> {
  return change(async ({ q, userId, lang, portfolio, market }) => {
    const x = isId(txId) ? portfolio.transactions.find(y => y.id === txId) : undefined;
    if (!x) return refuse(lang, 'المعاملة دي مش موجودة.', 'This transaction does not exist.');
    if (!!x.deletedAt === deleted) return { ok: true, id: x.id };
    const next = { ...portfolio, transactions: portfolio.transactions.map(y => (y.id === x.id ? { ...y, deletedAt: deleted ? new Date().toISOString() : null } : y)) };
    const problem = calculate(next, market).ledger.problems[0];
    if (problem) return { ok: false, errors: { form: problemText(problem, next, lang) } };
    await q('update app.transactions set deleted_at = case when $1 then now() end where id = $2 and user_id = $3', [deleted, x.id, userId]);
    return { ok: true, id: x.id };
  });
}

/** Goes back to following the stored market price after a price was typed by hand. */
export async function followMarket(assetId: unknown): Promise<Result> {
  return change(async ({ q, userId, lang, portfolio, market }) => {
    const a = isId(assetId) ? portfolio.assets.find(y => y.id === assetId) : undefined;
    const symbol = a?.category === 'cash' && a.currency !== 'EGP' ? a.currency : a?.category === 'gold' || a?.category === 'silver' ? a.category : null;
    if (!a || !symbol || !market[symbol]) return refuse(lang, 'مفيش سعر سوق للأصل ده دلوقتي.', 'There is no market price for this asset right now.');
    await q("update app.assets set price_mode = 'market' where id = $1 and user_id = $2", [a.id, userId]);
    return { ok: true, id: a.id };
  });
}

export async function renameAsset(assetId: unknown, name: unknown): Promise<Result> {
  return change(async ({ q, userId, lang, portfolio }) => {
    const n = typeof name === 'string' ? name.trim().slice(0, 60) : '';
    if (!isId(assetId) || !portfolio.assets.some(a => a.id === assetId) || !n) return refuse(lang, 'اكتب اسم.', 'Enter a name.');
    await q('update app.assets set name = $1 where id = $2 and user_id = $3', [n, assetId, userId]);
    return { ok: true, id: assetId };
  });
}

/** Clears every asset with its transactions and the daily totals. Liabilities go too only when the person says so. */
export async function clearAssets(withLiabilities: unknown): Promise<Result> {
  return change(async ({ q }) => {
    await q('select app.clear_assets($1)', [withLiabilities === true]);
    return { ok: true, id: '' };
  });
}

/** Clears one asset and its transactions for good. Other records linked to it keep their balances. */
export async function clearAsset(assetId: unknown): Promise<Result> {
  return change(async ({ q, lang }) => {
    // Already gone, for example from a second tap or another tab, is what the person asked for.
    if (!isId(assetId)) return refuse(lang, 'افتح الصفحة من جديد وجرّب تاني.', 'Reload the page and try again.');
    await q('select app.clear_asset($1)', [assetId]);
    return { ok: true, id: assetId };
  });
}
