// Says in words why a change can't be saved when it would take something below zero.
import type { Problem } from '../ledger';
import { dateText, tr, type Lang } from '../i18n';
import type { Portfolio, Tx } from '../types';
import type { Context } from './form';

export function fieldOf(p: Problem, x: Tx) {
  if (p.assetId && p.assetId === x.accountId) return 'accountId';
  return p.assetId && p.assetId === x.assetId && x.quantity ? 'quantity' : 'amount';
}
export function ownProblem(p: Problem, next: Portfolio, c: Context) {
  const t = tr(c.lang);
  if (p.liabilityId) return t(['أكبر من المتبقي عليك في اليوم ده.', 'That is more than you owed on that day.']);
  const name = next.assets.find(a => a.id === p.assetId)!.name, day = dateText(p.tx.date, c.lang);
  return t([`«${name}» مكانش فيه كفاية يوم ${day}.`, `“${name}” did not have enough on ${day}.`]);
}
export function problemText(p: Problem, next: Portfolio, lang: Lang) {
  const t = tr(lang), day = dateText(p.tx.date, lang), name = p.liabilityId ? next.liabilities.find(l => l.id === p.liabilityId)!.name : next.assets.find(a => a.id === p.assetId)!.name;
  return p.liabilityId
    ? t([`مش هينفع، لأن سداد «${name}» يوم ${day} هيبقى أكبر من المتبقي.`, `This can’t be saved: the ${day} repayment on “${name}” would be more than what is owed.`])
    : t([`مش هينفع، لأن «${name}» مش هيكفي معاملة يوم ${day}.`, `This can’t be saved: “${name}” would not cover the ${day} transaction.`]);
}
