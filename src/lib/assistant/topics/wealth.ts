// What the person has: its worth, how it is split, and what it gained.
import { CATEGORY } from '../../i18n';
import { D, changeSince, snapshotNear } from '../../ledger';
import type { Answerer } from '../scope';

export const netWorth: Answerer = c => {
  const { f, totals, t, unit } = c;
  return { title: t(['صافي ثروتك', 'Your net worth']), big: f.whole(totals.netWorth) + unit, rows: [[t(['إجمالي أصولك', 'Total assets']), f.whole(totals.totalAssets)], [t(['إجمالي التزاماتك', 'Total liabilities']), f.whole(totals.totalLiabilities.neg())]], note: totals.missing.length ? t([`مش محسوب لأن مالوش سعر: ${totals.missing.map(m => m.name).join('، ')}`, `Left out, no price: ${totals.missing.map(m => m.name).join(', ')}`]) : undefined, href: '/overview' };
};
export const change: Answerer = c => {
  const { f, totals, today, t, unit, day, tone, from, ask } = c;
  const whole = c.snapshots.filter(s => !s.missing.length && s.date < today), p = ask.period ?? 'month', s = totals.missing.length ? null : p === 'all' ? whole[0] ?? null : snapshotNear(whole, from[p], { day: 0, week: 2, month: 5, year: 20 }[p]) ?? whole[0] ?? null;
  if (!s) return { title: t(['التغيير', 'Change']), rows: [], note: t(['لسه مفيش يوم مسجل نقارن بيه.', 'There is no recorded day to compare with yet.']), href: '/overview' };
  const x = changeSince(s, totals); return { title: t([`التغيير من ${day(s.date)}`, `Change since ${day(s.date)}`]), big: f.signed(x.total) + unit, tone: tone(x.total), rows: [[t(['أضفته أو سحبته', 'Added or taken out']), f.signed(x.added)], [t(['من السوق والأرباح', 'Market and income']), f.signed(x.rest)]], href: '/analytics' };
};
export const holdings: Answerer = c => {
  const { f, t, unit, pool, unknown, about, sum } = c;
  const list = pool.filter(h => h.position.quantity.gt(0)).sort((a, b) => (b.value ?? new D(0)).cmp(a.value ?? 0));
  if (!list.length) return { title: about, rows: [], note: unknown ?? t(['مفيش عندك حاجة مسجلة منه.', 'You have none recorded.']), href: '/assets' };
  return { title: t([`قيمة ${about}`, `Worth of ${about}`]), big: f.whole(sum(list)) + unit, rows: list.slice(0, 8).map(h => [h.asset.unit === 'money' || h.asset.unit === 'own' ? h.asset.name : `${h.asset.name} (${f.quantity(h.asset, h.position.quantity)} ${f.unitName(h.asset)})`, h.value ? f.whole(h.value) : '—']), note: unknown, href: list.length === 1 ? `/assets/${list[0]!.asset.id}` : '/assets' };
};
export const split: Answerer = c => {
  const { f, totals, t } = c;
  return { title: t(['توزيع أصولك', 'How your assets are split']), rows: [...totals.byCategory].filter(([, v]) => v.gt(0)).sort((a, b) => b[1].cmp(a[1])).map(([k, v]) => [t(CATEGORY[k]), `${f.percent(v.div(totals.totalAssets).times(100), 0)}`]), href: '/analytics' };
};
export const profit: Answerer = c => {
  const { f, t, unit, tone, pool, unknown, about, ask } = c;
  const all = pool.filter(h => h.position.count > 0 && h.position.cost !== null && h.gain).map(h => ({ h, g: h.gain!.plus(h.position.realised).plus(h.position.income).minus(h.position.fees) })).filter(x => !(x.h.asset.category === 'cash' && x.h.asset.currency === 'EGP')).sort((a, b) => b.g.cmp(a.g)), left = pool.filter(h => h.position.quantity.gt(0) && h.position.cost === null && !(h.asset.category === 'cash' && h.asset.currency === 'EGP'));
  const note = [unknown, left.length ? t([`مش محسوب لأن سعر شراه ناقص: ${left.map(h => h.asset.name).join('، ')}`, `Left out, purchase price missing: ${left.map(h => h.asset.name).join(', ')}`]) : ''].filter(Boolean).join(' ') || undefined;
  if (!all.length) return { title: t(['المكسب والخسارة', 'Gains and losses']), rows: [], note: note ?? t(['مفيش أصل مكتوب سعر شراه.', 'No asset has a purchase price.']), href: '/analytics' };
  if (ask.order) { const list = ask.order === 'best' ? all : [...all].reverse(), x = list[0]!, right = ask.order === 'best' ? x.g.gt(0) : x.g.lt(0); if (!right) return { title: ask.order === 'best' ? t(['مفيش أصل كسبان دلوقتي', 'Nothing is up right now']) : t(['مفيش أصل خسران دلوقتي', 'Nothing is down right now']), rows: list.slice(0, 3).map(y => [y.h.asset.name, f.signed(y.g)]), note, href: '/analytics' }; return { title: `${ask.order === 'best' ? t(['أكتر حاجة كسبت فيها', 'Your biggest gain']) : t(['أكتر حاجة خسرت فيها', 'Your biggest loss'])}: ${x.h.asset.name}`, big: f.signed(x.g) + unit, tone: tone(x.g), rows: list.slice(1, 4).map(y => [y.h.asset.name, f.signed(y.g)]), note, href: `/assets/${x.h.asset.id}` }; }
  const g = all.reduce((s, x) => s.plus(x.g), new D(0)); return { title: t([`مكسبك أو خسارتك في ${about}`, `Gain or loss on ${about}`]), big: f.signed(g) + unit, tone: tone(g), rows: all.length > 1 ? all.slice(0, 8).map(x => [x.h.asset.name, f.signed(x.g)]) : [], note, href: all.length === 1 ? `/assets/${all[0]!.h.asset.id}` : '/analytics' };
};
export const income: Answerer = c => {
  const { f, t, unit, pool, unknown } = c;
  const list = pool.filter(h => h.position.income.gt(0)).sort((a, b) => b.position.income.cmp(a.position.income)); return { title: t(['أرباح وفوايد استلمتها', 'Income you received']), big: f.whole(list.reduce((s, h) => s.plus(h.position.income), new D(0))) + unit, rows: list.slice(0, 8).map(h => [h.asset.name, f.whole(h.position.income)]), note: unknown, href: '/analytics' };
};
