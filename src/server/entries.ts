import 'server-only';
import { prepareAsset, prepareTx, type Prepared, type Values } from '@/lib/entry';
import { today } from '@/lib/i18n';
import type { DayPrices, Tx } from '@/lib/types';
import { LIMIT, refuse, type Change, type Result } from './change';
import { addAsset, addTx, changeTx } from './records';

const failed = (p: Prepared): Result => ({ ok: false, errors: Object.keys(p.errors).length ? p.errors : { form: '—' } });

/** Checks a new asset against the person's own records and writes it. */
export async function writeAsset({ q, userId, lang, portfolio, market }: Change, v: Values, ids: { asset: string; tx: string }, day: DayPrices | null): Promise<Result> {
  // A second tap on Save arrives with the same id and changes nothing.
  if (portfolio.assets.some(a => a.id === ids.asset)) return { ok: true, id: ids.asset };
  if (portfolio.transactions.length >= LIMIT) return refuse(lang, 'وصلت لأقصى عدد معاملات.', 'You have reached the maximum number of transactions.');
  const p = prepareAsset(v, ids, { portfolio, market, today: today(), lang, day });
  if (Object.keys(p.errors).length || !p.asset || !p.tx) return failed(p);
  await addAsset(q, userId, p.asset); await addTx(q, userId, p.tx);
  return { ok: true, id: ids.asset };
}

/** Writes a new transaction, or the new version of `old`. */
export async function writeTx({ q, userId, lang, portfolio, market }: Change, v: Values, ids: { tx: string; liability: string }, day: DayPrices | null, old?: Tx): Promise<Result> {
  if (!old && portfolio.transactions.some(x => x.id === ids.tx)) return { ok: true, id: ids.tx };
  if (!old && portfolio.transactions.length >= LIMIT) return refuse(lang, 'وصلت لأقصى عدد معاملات.', 'You have reached the maximum number of transactions.');
  const p = prepareTx(v, ids, { portfolio, market, today: today(), lang, day }, old);
  if (Object.keys(p.errors).length || !p.tx) return failed(p);
  if (p.liability) {
    if (old) await q('update app.liabilities set name = $1 where id = $2 and user_id = $3', [p.liability.name, p.liability.id, userId]);
    else await q('insert into app.liabilities (id, user_id, name, currency) values ($1, $2, $3, $4)', [p.liability.id, userId, p.liability.name, p.liability.currency]);
  }
  if (p.asset) await q('update app.assets set acquired_on = $1 where id = $2 and user_id = $3', [p.asset.acquiredOn, p.asset.id, userId]);
  if (old) await changeTx(q, userId, p.tx); else await addTx(q, userId, p.tx);
  if (p.tx.type === 'value') await q("update app.assets set price_mode = 'manual' where id = $1 and user_id = $2", [p.tx.assetId, userId]);
  return { ok: true, id: ids.tx };
}
