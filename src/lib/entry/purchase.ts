import { D, priceOn } from '../ledger';
import type { Asset, Tx } from '../types';
import type { Context, Reader, Values } from './form';

/** Reads how an asset was come by. What it cost is always needed, because nothing can say whether it gained without it. */
export function readPurchase(r: Reader, v: Values, c: Context, asset: Asset, x: Tx) {
  const metal = asset.unit === 'gram', before = { on: asset.acquiredOn, price: x.dayPrice, source: x.daySource };
  x.gift = v.gift === 'yes'; x.making = x.dayPrice = x.daySource = null;
  const on = asset.acquiredOn = r.day('acquiredOn', metal);
  if (metal) {
    const typed = r.number('dayPrice', 6, false), found = on && c.day?.date === on ? priceOn(asset, c.day) : null;
    if (typed) x.dayPrice = typed;
    else if (found) { x.dayPrice = found; x.daySource = c.day!.source; }
    else if (before.source && before.on === on) { x.dayPrice = before.price; x.daySource = before.source; }
  }
  // A gift of gold is worth its metal on the day, unless the person says otherwise.
  const worth = x.gift && x.dayPrice && x.quantity ? new D(x.dayPrice).times(x.quantity).toDecimalPlaces(2) : null;
  x.cost = r.number('cost', 2, !worth?.gt(0)) ?? (r.errors.cost || !worth ? null : worth.toFixed());
  if (metal && !x.gift) {
    x.making = r.number('making', 2, false, undefined, true);
    if (x.making && x.cost && new D(x.making).gte(x.cost)) r.errors.making = r.t(['المصنعية لازم تكون أقل من اللي دفعته كله.', 'The making charge has to be less than everything you paid.']);
  }
}
