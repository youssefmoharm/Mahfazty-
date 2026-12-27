import Link from 'next/link';
import type { Fmt } from '@/lib/format';
import { isFresh } from '@/lib/alerts';
import { momentText, type Pair } from '@/lib/i18n';
import { D } from '@/lib/ledger';
import type { MarketPrice, MarketSymbol } from '@/lib/types';
import { Chip, Num } from './ui';

export const METALS: [MarketSymbol, string, Pair][] = [['gold', '1000', ['دهب عيار 24', 'Gold 24K']], ['gold', '875', ['دهب عيار 21', 'Gold 21K']], ['gold', '750', ['دهب عيار 18', 'Gold 18K']], ['silver', '999', ['فضة 999', 'Silver 999']]];
/** Pounds per gram at a purity, or per unit of a currency. */
export const priceAt = (price: string, fineness?: string) => new D(price).times(fineness ?? 1000).div(1000).toDecimalPlaces(2);

/** The change since about a day earlier, from the same source. */
export function Move({ now, before, f, fineness }: { now: string; before?: { price: string; observedAt: string }; f: Fmt; fineness?: string }) {
  if (!before) return <span className="s">{f.t(['التغيير هيظهر بعد يوم', 'Change appears after a day'])}</span>;
  const d = priceAt(now, fineness).minus(priceAt(before.price, fineness)), pc = new D(now).div(before.price).minus(1).times(100);
  if (d.isZero()) return <span className="s">{f.t(['من غير تغيير', 'No change'])}</span>;
  return <span className={d.lt(0) ? 'down' : 'up'}><Num>{d.lt(0) ? '−' : '+'}{d.abs().toFixed(2)} ({d.lt(0) ? '−' : '+'}{f.percent(pc, 2)})</Num></span>;
}
export function MarketRow({ symbol, name, fineness, m, before, f }: { symbol: MarketSymbol; name: Pair; fineness?: string; m: MarketPrice; before?: { price: string; observedAt: string }; f: Fmt }) {
  return <Link className="item" href={`/markets/${symbol}${fineness && symbol === 'gold' ? `?k=${fineness}` : ''}`}><b>{f.t(name)}</b><b className="n">{priceAt(m.price, fineness).toNumber().toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
    <span className="s">{momentText(m.observedAt, f.view.lang)} {isFresh(m) ? null : <Chip k="old" f={f} />}</span><span className="s"><Move now={m.price} before={before} f={f} fineness={fineness} /></span></Link>;
}
/** The world gold market closes from Friday night to Sunday night, so its price stands still. */
export const goldClosed = (now = new Date()) => { const d = now.getUTCDay(), h = now.getUTCHours(); return d === 6 || (d === 5 && h >= 22) || (d === 0 && h < 23); };
