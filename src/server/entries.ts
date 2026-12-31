import 'server-only';
import { prepareAsset, prepareTx, type Prepared, type Values } from '@/lib/entry';
import { today } from '@/lib/i18n';
import type { DayPrices, Tx } from '@/lib/types';
import { full, isFull, type Change, type Result } from './change';
import { addAsset, addLiability, addTx, changeTx, renameLiability, setAcquired, setPriceMode } from './store/portfolio';

const failed = (p: Prepared): Result => ({ ok: false, errors: Object.keys(p.errors).length ? p.errors : { form: '—' } });

/** Checks a new asset against the person's own records and writes it. */
export async function writeAsset({ q, userId, lang, portfolio, market }: Change, v: Values, ids: { asset: string; tx: string }, day: DayPrices | null): Promise<Result> {
  // A second tap on Save arrives with the same id and changes nothing.
  if (portfolio.assets.some(a => a.id === ids.asset)) return { ok: true, id: ids.asset };
  if (isFull(portfolio)) return full(lang);
  const p = prepareAsset(v, ids, { portfolio, market, today: today(), lang, day });
  if (Object.keys(p.errors).length || !p.asset || !p.tx) return failed(p);
  await addAsset(q, userId, p.asset); await addTx(q, userId, p.tx);
  return { ok: true, id: ids.asset };
}

/** Writes a new transaction, or the new version of `old`. */
export async function writeTx({ q, userId, lang, portfolio, market }: Change, v: Values, ids: { tx: string; liability: string }, day: DayPrices | null, old?: Tx): Promise<Result> {
  if (!old && portfolio.transactions.some(x => x.id === ids.tx)) return { ok: true, id: ids.tx };
  if (!old && isFull(portfolio)) return full(lang);
  const p = prepareTx(v, ids, { portfolio, market, today: today(), lang, day }, old);
  if (Object.keys(p.errors).length || !p.tx) return failed(p);
  if (p.liability) {
    if (old) await renameLiability(q, userId, p.liability.id, p.liability.name);
    else await addLiability(q, userId, p.liability);
  }
  if (p.asset) await setAcquired(q, userId, p.asset.id, p.asset.acquiredOn);
  if (old) await changeTx(q, userId, p.tx); else await addTx(q, userId, p.tx);
  if (p.tx.type === 'value') await setPriceMode(q, userId, p.tx.assetId!, 'manual');
  return { ok: true, id: ids.tx };
}
