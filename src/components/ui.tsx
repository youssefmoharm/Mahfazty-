import Link from 'next/link';
import type { ReactNode } from 'react';
import { CATEGORY, CURRENCY, TYPE, dateText, priceName, type Pair } from '@/lib/i18n';
import { Art, type Scene } from './art';
import { SwipeAsset, SwipeTx } from './swipe';
import type { Fmt } from '@/lib/format';
import { TYPED_DAYS, daysSince, isFresh } from '@/lib/alerts';
import { D, isPound, type Totals, type Valued } from '@/lib/ledger';
import { isSaved, type Category, type Portfolio, type Tx } from '@/lib/types';

export const PAINT: Record<Category, string> = {
  real_estate: 'var(--chart-real-estate)', gold: 'var(--chart-gold)', stocks: 'var(--chart-stocks)', funds: 'var(--chart-funds)', cash: 'var(--chart-cash)', silver: 'var(--chart-silver)', savings: 'var(--information)', lent: 'var(--chart-net-worth)',
  other: 'repeating-linear-gradient(45deg,var(--text-muted) 0 2px,var(--surface) 2px 5px)',
};
export const Dot = ({ c }: { c: Category }) => <i className="dot" style={{ background: PAINT[c] }} />;
export const Num = ({ children }: { children: ReactNode }) => <span className="n">{children}</span>;

export function Logo({ lang, mark }: { lang: 'ar' | 'en'; mark?: boolean }) {
  const name = mark ? 'mark' : `logo-compact-${lang === 'ar' ? 'rtl' : 'ltr'}`;
  return <>{(['light', 'dark'] as const).map(m => <img key={m} className={`${m}-only`} src={`/brand/${name}-${m}.svg`} alt="محفظتى" />)}</>;
}

export type Status = 'ok' | 'old' | 'est' | 'man' | 'none';
const STATUS: Record<Status, [string, string, Pair]> = {
  ok: ['ok', 'success', ['محدّث', 'Current']], old: ['old', 'warning', ['غير محدّث', 'Not current']], est: ['', 'information', ['تقديري', 'Estimate']],
  man: ['', 'information', ['سعر يدوي', 'Manual price']], none: ['old', 'warning', ['من غير سعر', 'No price']],
};
export function Chip({ k, f }: { k: Status; f: Fmt }) {
  const [c, tone, name] = STATUS[k];
  return <span className={`chip ${c}`} style={{ '--b': `var(--${tone}-soft)`, '--f': `var(--${tone})` } as React.CSSProperties}>{f.t(name)}</span>;
}
export function statusOf(h: Valued, today: string): Status {
  if (isPound(h.asset)) return 'ok';
  if (h.value === null) return 'none';
  if (h.asset.unit === 'own') return 'est';
  if (h.source === 'entered') return h.pricedOn && daysSince(h.pricedOn, today) > TYPED_DAYS ? 'old' : 'man';
  return h.pricedOn && !isFresh({ source: h.sourceName ?? '', observedAt: h.pricedOn }) ? 'old' : 'ok';
}

export function Gain({ g, of, f, none }: { g: D | null; of?: D | null; f: Fmt; none?: Pair }) {
  if (g === null) return <span className="s">{f.t(none ?? ['التكلفة مش مكتوبة', 'Cost not entered'])}</span>;
  if (g.abs().lt(0.005)) return <span className="s">{f.t(['من غير تغيير', 'No change'])}</span>;
  return <span className={g.lt(0) ? 'down' : 'up'}><Num>{f.signed(g)}{of?.gt(0) ? ` (${g.lt(0) ? '−' : '+'}${f.percent(g.div(of).times(100))})` : ''}</Num></span>;
}

export const Allocation = ({ totals }: { totals: Totals }) => (
  <div className="bar" aria-hidden="true">{[...totals.byCategory].filter(([, v]) => v.gt(0)).sort((a, b) => b[1].cmp(a[1])).map(([k, v]) => <i key={k} style={{ flex: v.div(totals.totalAssets).toNumber(), background: PAINT[k] }} />)}</div>
);

export function AssetRow({ h, f, today }: { h: Valued; f: Fmt; today: string }) {
  const s = statusOf(h, today);
  const row = (
    <Link className="item" href={`/assets/${h.asset.id}`}>
      <b>{h.asset.name}</b><b className="n">{h.value ? f.whole(h.value) : '—'}</b>
      <span className="s">{isPound(h.asset) ? f.t(['رصيد من معاملاتك', 'Balance from your transactions']) : <><Num>{f.quantity(h.asset, h.position.quantity)}</Num> {f.unitName(h.asset)}</>} {s === 'ok' ? null : <Chip k={s} f={f} />}</span>
      <span className="s">{isPound(h.asset) ? f.t(['رصيد نقدي', 'Cash balance']) : h.value === null ? f.t(['مش محسوب في الإجمالي', 'Not in the total']) : <Gain g={h.gain} of={h.position.cost} f={f} />}</span>
    </Link>
  );
  // Certificates, circles and loans are recorded from their own pages.
  return isSaved(h.asset) ? row : <SwipeAsset id={h.asset.id} name={h.asset.name} cash={h.asset.category === 'cash'} pound={isPound(h.asset)} lang={f.view.lang}>{row}</SwipeAsset>;
}

const nameOf = (p: Portfolio, id: string | null) => p.assets.find(a => a.id === id)?.name ?? '';
const SAVED: Record<string, Partial<Record<Tx['type'], Pair>>> = {
  certificate: { open: ['شهادة عندك', 'Certificate you had'], buy: ['ربط شهادة', 'Certificate opened'], sell: ['صرف شهادة', 'Certificate cashed in'], interest: ['عائد شهادة', 'Certificate interest'] },
  circle: { open: ['أقساط جمعية مدفوعة', 'Circle payments so far'], buy: ['قسط جمعية', 'Circle payment'], sell: ['قبض جمعية', 'Circle turn received'] },
  lent: { open: ['سلفة عند حد', 'Money lent earlier'], buy: ['سلّفت', 'Lent'], sell: ['رجعلك من', 'Paid back by'] },
};
const PROPERTY: Partial<Record<Tx['type'], Pair>> = { dividend: ['إيجار', 'Rent'], fee: ['مصاريف عقار', 'Property expense'] };
export function typeName(x: Tx, p: Portfolio): Pair {
  const a = p.assets.find(y => y.id === x.assetId);
  return (a && isSaved(a) ? SAVED[a.form ?? 'lent']?.[x.type] : a?.category === 'real_estate' ? PROPERTY[x.type] : undefined) ?? TYPE[x.type];
}
export const txTitle = (x: Tx, p: Portfolio, f: Fmt) => `${f.t(typeName(x, p))}: ${x.liabilityId ? p.liabilities.find(l => l.id === x.liabilityId)?.name : nameOf(p, x.assetId)}`;
export function txAmount(x: Tx, p: Portfolio, f: Fmt): string {
  const a = p.assets.find(y => y.id === x.assetId), money = (v: string) => `${f.own(v)} ${f.t(CURRENCY[x.currency])}`;
  if (x.amount) return money(x.amount);
  if (x.type === 'value') return `${f.view.hide ? '••••' : f.price(x.price!)} ${f.t(CURRENCY[x.currency])}`;
  if (a?.unit === 'money') return `${f.own(x.quantity!)} ${f.t(CURRENCY[a.currency])}`;
  return money(new D(x.quantity!).times(x.price!).toDecimalPlaces(2).toFixed());
}
export function txWhere(x: Tx, p: Portfolio, f: Fmt): string {
  const { t } = f, n = nameOf(p, x.accountId);
  if (x.type === 'transfer') return t([`إلى ${nameOf(p, x.toAssetId)}`, `to ${nameOf(p, x.toAssetId)}`]);
  if (x.type === 'value') { const a = p.assets.find(y => y.id === x.assetId); return a ? t(priceName(a)) : ''; }
  if (['buy', 'fee', 'repay'].includes(x.type)) return n ? t([`من ${n}`, `from ${n}`]) : t(['من فلوس برّه محفظتك', 'from money outside your portfolio']);
  if (['sell', 'dividend', 'interest', 'borrow'].includes(x.type)) return n ? t([`على ${n}`, `into ${n}`]) : t(['برّه محفظتك', 'outside your portfolio']);
  return '';
}
export function TxRow({ x, p, f, totals }: { x: Tx; p: Portfolio; f: Fmt; totals: Totals }) {
  const g = totals.ledger.saleGains.get(x.id), a = p.assets.find(y => y.id === x.assetId);
  const detail = [dateText(x.date, f.view.lang), x.quantity && x.type !== 'open' && a ? `${f.quantity(a, x.quantity)} ${f.unitName(a)}` : '', txWhere(x, p, f), x.edits && !x.deletedAt ? f.t(['اتعدلت', 'Edited']) : '', x.deletedAt ? f.t(['محذوفة', 'Deleted']) : ''].filter(Boolean).join(f.t(['، ', ', ']));
  const row = (
    <Link className={`item${x.deletedAt ? ' gone' : ''}`} href={`/transactions/${x.id}`}>
      <b>{txTitle(x, p, f)}</b><b className="m">{txAmount(x, p, f)}</b><span className="s">{detail}</span><span className="s">{g ? <Gain g={g} f={f} /> : null}</span>
    </Link>
  );
  return x.deletedAt ? row : <SwipeTx id={x.id} name={txTitle(x, p, f)} lang={f.view.lang}>{row}</SwipeTx>;
}
export const newest = (list: Tx[]) => [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.seq - a.seq));

export const Empty = ({ title, text, art = 'jar', page, children }: { title: string; text: string; art?: Scene; /** The whole page says this, so it is the page’s heading. */ page?: boolean; children?: ReactNode }) => <section className="card empty"><Art n={art} />{page ? <h1>{title}</h1> : <h2>{title}</h2>}<p className="s">{text}</p>{children ? <p className="mt">{children}</p> : null}</section>;
/** Holds the place of a card whose figures are still being worked out. */
export const Wait = ({ lang }: { lang: 'ar' | 'en' }) => <div className="wait"><span className="sr">{lang === 'ar' ? 'لحظة…' : 'One moment…'}</span><i /><i /><i /></div>;
export const categoryName = (h: Valued, f: Fmt) => h.asset.kind || f.t(CATEGORY[h.asset.category]);
