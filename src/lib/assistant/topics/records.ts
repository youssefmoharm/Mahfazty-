// What is written down: debts and transactions.
import { TYPE } from '../../i18n';
import { D } from '../../ledger';
import type { Answerer } from '../scope';

export const debts: Answerer = c => {
  const { f, totals, portfolio, t, unit } = c;
  const rows = portfolio.liabilities.flatMap((l): [string, string][] => { const b = totals.ledger.debts.get(l.id)!.balance; return b.gt(0) ? [[l.name, f.own(b) + (l.currency === 'EGP' ? '' : ` ${l.currency}`)]] : []; }); return { title: rows.length ? t(['اللي عليك', 'What you owe']) : t(['مفيش عليك حاجة مسجلة', 'You have no recorded debts']), ...(rows.length ? { big: f.whole(totals.totalLiabilities) + unit } : {}), rows, href: '/assets' };
};
export const transactions: Answerer = c => {
  const { f, portfolio, t, unit, day, found, pool, unknown, from, ask } = c;
  const start = from[ask.period ?? 'all'], ids = new Set(pool.map(h => h.asset.id)), narrow = ask.kind || found.length, list = portfolio.transactions.filter(x => !x.deletedAt && x.date >= start && (!ask.type || x.type === ask.type) && (!narrow || [x.assetId, x.toAssetId, x.accountId].some(i => i && ids.has(i)))).sort((a, b) => b.date.localeCompare(a.date) || b.seq - a.seq);
  const paid = list.reduce((s, x) => s.plus(new D(x.amount ?? x.cost ?? 0).times(x.amount ? x.rate : 1)), new D(0)), name = (x: (typeof list)[0]) => portfolio.assets.find(a => a.id === x.assetId)?.name ?? portfolio.liabilities.find(l => l.id === x.liabilityId)?.name ?? '';
  return { title: `${ask.type ? t(TYPE[ask.type]) : t(['المعاملات', 'Transactions'])}: ${list.length}`, ...(ask.type && list.length ? { big: f.whole(paid) + unit } : {}), rows: list.slice(0, 6).map(x => [`${day(x.date)}، ${t(TYPE[x.type])}، ${name(x)}`.replace(/،/g, t(['،', ','])), x.amount ?? x.cost ? f.own((x.amount ?? x.cost)!) : '—']), note: unknown, href: '/transactions' };
};
