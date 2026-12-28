// What is due or coming, and what the person is saving for.
import { progress } from '../../goals';
import { certificateState, circleState } from '../../savings';
import { zakat as zakatOf } from '../../zakat';
import type { Answerer } from '../scope';

export const zakat: Answerer = c => {
  const { f, totals, market, today, portfolio, t, unit, day } = c;
  const z = zakatOf(portfolio, totals, market, c.rules, today); return { title: t(['الزكاة الواجبة لحد النهارده', 'Zakat due up to today']), big: z.nisab ? f.whole(z.due) + unit : '—', rows: z.nisab ? [[t(['النصاب', 'Threshold']), f.whole(z.nisab)], [t(['صافي الأموال المحسوبة', 'Net wealth counted']), f.whole(z.net)], ...(z.next ? [[t(['الميعاد الجاي', 'Next date']), day(z.next)] as [string, string]] : [])] : [], note: t(['تقدير بالقواعد اللي اخترتها، راجعه مع عالم تثق فيه.', 'An estimate by the rules you chose; confirm it with a scholar you trust.']), href: '/zakat' };
};
export const goals: Answerer = c => {
  const { f, totals, market, today, t } = c;
  return { title: c.goals.length ? t(['أهدافك', 'Your goals']) : t(['لسه مفيش أهداف', 'No goals yet']), rows: c.goals.map(g => { const p = progress(g, totals, market, today); return [g.name, p.percent ? `${f.percent(p.percent, 0)} (${f.whole(p.saved)} / ${f.whole(p.target!)})` : '—']; }), href: '/goals' };
};
export const savings: Answerer = c => {
  const { f, today, portfolio, t, day } = c;
  const rows: [string, string, string][] = [];
  for (const x of c.plans.certificates) { const s = certificateState(x, portfolio, today), n = portfolio.assets.find(a => a.id === x.assetId)?.name ?? ''; if (s.principal.gt(0) && s.next) rows.push([s.next.date, t([`عائد ${n}`, `${n} interest`]), f.own(s.next.amount)]); if (s.principal.gt(0) && x.endsOn >= today) rows.push([x.endsOn, t([`${n} بتخلص`, `${n} matures`]), f.own(s.principal)]); }
  for (const x of c.plans.circles) { const s = circleState(x, portfolio, today), n = portfolio.assets.find(a => a.id === x.assetId)?.name ?? ''; if (s.next) rows.push([s.next, t([`قسط ${n}`, `${n} payment`]), f.own(x.installment)]); }
  rows.sort((a, b) => a[0].localeCompare(b[0])); return { title: rows.length ? t(['المواعيد الجاية', 'Coming up']) : t(['مفيش شهادات أو جمعيات ليها مواعيد جاية', 'No certificate or circle has a coming date']), rows: rows.slice(0, 8).map(([d, n, a]) => [`${day(d)}${t(['،', ','])} ${n}`, a]), href: '/assets' };
};
export const alerts: Answerer = c => {
  const { t } = c;
  return { title: c.alerts.length ? t(['محتاج انتباهك', 'Needs your attention']) : t(['مفيش حاجة مطلوبة منك', 'Nothing needs you']), rows: c.alerts.slice(0, 6).map(a => [t(a.title), '']), href: '/alerts' };
};
