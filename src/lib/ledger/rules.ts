// What each type of transaction does to the holdings and debts. A new type needs a rule here, and nothing in the replay changes.
import type { Asset, Tx, TxType } from '../types';
import { putIn, takeOut, type Debt, type Position } from './holding';
import { D, isPound, money } from './money';

/** One transaction, with what it touches and the ways money can move because of it. */
export interface Step {
  tx: Tx;
  amount: D;
  fee: D;
  quantity: D;
  /** Pounds per unit of the transaction's currency. */
  rate: D;
  /** The asset and its position, for a type that has one. */
  asset: () => Asset;
  position: () => Position;
  target: () => Position;
  debt: () => Debt;
  /** An amount in the transaction's currency, in pounds. */
  pounds: (v: D) => D;
  /** Money entering (+) or leaving (−) the portfolio from outside, in pounds. */
  outside: (v: D) => void;
  /** Money moving through one of the person's own accounts, in the transaction's currency. */
  account: (v: D) => void;
  sold: (gain: D) => void;
}
type Rule = (s: Step) => void;

/** Through the person's account when one was chosen, and from or to outside otherwise. */
const settle = (s: Step, v: D, external: D) => (s.tx.accountId ? s.account(v) : s.outside(external));
/** A price the person typed stays the newest one until a later day has another. */
const enterPrice = ({ tx, position }: Step) => {
  const pos = position();
  if (tx.price && (!pos.entered || tx.date >= pos.entered.date)) pos.entered = { price: new D(tx.price), date: tx.date };
};

export const RULES: Record<TxType, Rule> = {
  open: s => {
    const pos = s.position(), value = money(s.quantity.times(s.tx.price ?? 0).times(s.rate));
    putIn(pos, s.quantity, s.tx.cost === null ? null : new D(s.tx.cost)); enterPrice(s);
    pos.put = pos.put.plus(value); s.outside(value);
  },
  buy: s => {
    const pos = s.position(), paid = s.pounds(s.amount.plus(s.fee));
    putIn(pos, s.quantity, paid); pos.put = pos.put.plus(paid);
    settle(s, s.amount.plus(s.fee).neg(), paid);
  },
  sell: s => {
    const pos = s.position(), net = s.pounds(s.amount.minus(s.fee)), cost = takeOut(pos, s.quantity, false);
    if (cost !== null) { const gain = net.minus(cost); s.sold(gain); pos.realised = pos.realised.plus(gain); }
    pos.put = pos.put.minus(net);
    settle(s, s.amount.minus(s.fee), net.neg());
  },
  deposit: s => {
    const pos = s.position(), v = s.pounds(s.amount);
    putIn(pos, s.amount, v); pos.put = pos.put.plus(v); s.outside(v);
  },
  withdraw: s => {
    const pos = s.position(), v = s.pounds(s.amount), pound = isPound(s.asset()), cost = takeOut(pos, s.amount, pound);
    if (!pound && cost) pos.realised = pos.realised.plus(v.minus(cost));
    pos.put = pos.put.minus(v); s.outside(v.neg());
  },
  // A transfer carries its cost along: no added money and no gain.
  transfer: s => {
    const from = s.position(), to = s.target(), v = s.pounds(s.amount), cost = takeOut(from, s.amount, isPound(s.asset()));
    putIn(to, s.amount, cost); to.count++;
    from.put = from.put.minus(v); to.put = to.put.plus(v);
  },
  dividend: s => receive(s),
  interest: s => receive(s),
  fee: s => { const pos = s.position(); pos.fees = pos.fees.plus(s.pounds(s.amount)); if (s.tx.accountId) s.account(s.amount.neg()); },
  value: enterPrice,
  borrow: s => { const debt = s.debt(); debt.balance = debt.balance.plus(s.amount); settle(s, s.amount, s.pounds(s.amount).neg()); },
  repay: s => {
    const debt = s.debt(); debt.balance = debt.balance.minus(s.amount); debt.lastPaid = s.tx.date;
    // Interest paid from outside never touched the portfolio, so only the principal counts as added.
    settle(s, s.amount.plus(s.fee).neg(), s.pounds(s.amount));
  },
};
function receive(s: Step) { const pos = s.position(); pos.income = pos.income.plus(s.pounds(s.amount)); if (s.tx.accountId) s.account(s.amount); }
