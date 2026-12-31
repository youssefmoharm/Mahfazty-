// Starting a new transaction, for every form and page that records one.
import type { Portfolio, Tx, TxType } from './types';

/** A transaction with nothing filled in but its type and day. */
export const newTx = (id: string, type: TxType, date: string, seq: number): Tx => ({
  id, seq, type, date, assetId: null, toAssetId: null, accountId: null, liabilityId: null, quantity: null, amount: null,
  currency: 'EGP', rate: '1', price: null, cost: null, gift: false, making: null, dayPrice: null, daySource: null, fee: null, memo: null, createdAt: new Date().toISOString(), deletedAt: null, edits: 0,
});
/** The place after everything recorded so far. */
export const nextSeq = (p: Portfolio) => p.transactions.reduce((m, x) => Math.max(m, x.seq), 0) + 1;
