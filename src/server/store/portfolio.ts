import 'server-only';
import type { Asset, Liability, Portfolio, Tx } from '@/lib/types';
import type { Query } from '../db';

/** Assets, debts and the transactions between them. */
const iso = (x: Date | null) => (x ? x.toISOString() : null);

export async function loadPortfolio(q: Query, userId: string): Promise<Portfolio> {
  const assets = await q('select * from app.assets where user_id = $1 order by created_at, id', [userId]);
  const liabilities = await q('select * from app.liabilities where user_id = $1 order by created_at, id', [userId]);
  const txs = await q('select * from app.transactions where user_id = $1 order by occurred_on, seq', [userId]);
  return {
    assets: assets.rows.map((a): Asset => ({ id: a.id, category: a.category, name: a.name, unit: a.unit, currency: a.currency, fineness: a.fineness, form: a.form, kind: a.kind, location: a.location, acquiredOn: a.acquired_on, priceMode: a.price_mode })),
    liabilities: liabilities.rows.map((l): Liability => ({ id: l.id, name: l.name, currency: l.currency })),
    transactions: txs.rows.map((x): Tx => ({
      id: x.id, seq: Number(x.seq), type: x.type, date: x.occurred_on, assetId: x.asset_id, toAssetId: x.to_asset_id, accountId: x.account_id, liabilityId: x.liability_id,
      quantity: x.quantity, amount: x.amount, currency: x.currency, rate: x.rate, price: x.price, cost: x.cost, gift: x.gift, making: x.making, dayPrice: x.day_price, daySource: x.day_source, fee: x.fee, memo: x.memo,
      createdAt: iso(x.created_at)!, deletedAt: iso(x.deleted_at), edits: x.version - 1,
    })),
  };
}

export async function addAsset(q: Query, userId: string, a: Asset) {
  await q(`insert into app.assets (id, user_id, category, name, unit, currency, fineness, form, kind, location, acquired_on, price_mode) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [a.id, userId, a.category, a.name, a.unit, a.currency, a.fineness, a.form, a.kind, a.location, a.acquiredOn, a.priceMode]);
}
const VALUES = (x: Tx) => [x.date, x.assetId, x.toAssetId, x.accountId, x.liabilityId, x.quantity, x.amount, x.currency, x.rate, x.price, x.cost, x.fee, x.memo, x.gift, x.making, x.dayPrice, x.daySource];
export async function addTx(q: Query, userId: string, x: Tx) {
  await q(`insert into app.transactions (occurred_on, asset_id, to_asset_id, account_id, liability_id, quantity, amount, currency, rate, price, cost, fee, memo, gift, making, day_price, day_source, id, user_id, type)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)`, [...VALUES(x), x.id, userId, x.type]);
}
export async function changeTx(q: Query, userId: string, x: Tx) {
  await q(`update app.transactions set occurred_on = $1, asset_id = $2, to_asset_id = $3, account_id = $4, liability_id = $5, quantity = $6, amount = $7, currency = $8, rate = $9,
    price = $10, cost = $11, fee = $12, memo = $13, gift = $14, making = $15, day_price = $16, day_source = $17 where id = $18 and user_id = $19`, [...VALUES(x), x.id, userId]);
}
/** What each version of a transaction said before it was changed, oldest first. */
export const loadRevisions = async (q: Query, txId: string) => (await q<{ before: Record<string, unknown>; changed_at: Date }>('select before, changed_at from app.transaction_revisions where transaction_id = $1 order by version', [txId])).rows;
export const markDeleted = (q: Query, userId: string, txId: string, deleted: boolean) => q('update app.transactions set deleted_at = case when $1 then now() end where id = $2 and user_id = $3', [deleted, txId, userId]);

export const renameAsset = (q: Query, userId: string, id: string, name: string) => q('update app.assets set name = $1 where id = $2 and user_id = $3', [name, id, userId]);
export const setAcquired = (q: Query, userId: string, id: string, on: string | null) => q('update app.assets set acquired_on = $1 where id = $2 and user_id = $3', [on, id, userId]);
export const setPriceMode = (q: Query, userId: string, id: string, mode: Asset['priceMode']) => q('update app.assets set price_mode = $1 where id = $2 and user_id = $3', [mode, id, userId]);
/** Clears one asset and its transactions for good. */
export const clearAsset = (q: Query, id: string) => q('select app.clear_asset($1)', [id]);
export const clearAssets = (q: Query, withLiabilities: boolean) => q('select app.clear_assets($1)', [withLiabilities]);

export const addLiability = (q: Query, userId: string, l: Liability) => q('insert into app.liabilities (id, user_id, name, currency) values ($1, $2, $3, $4)', [l.id, userId, l.name, l.currency]);
export const renameLiability = (q: Query, userId: string, id: string, name: string) => q('update app.liabilities set name = $1 where id = $2 and user_id = $3', [name, id, userId]);
