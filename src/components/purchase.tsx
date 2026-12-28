'use client';
import { useEffect, useState } from 'react';
import { pricesOn } from '@/app/actions/records';
import type { Values } from '@/lib/entry';
import { digits, readNumber, type Fmt } from '@/lib/format';
import { CURRENCY, dateText } from '@/lib/i18n';
import { priceOn, purchase, type Purchase } from '@/lib/ledger';
import { FIRST_DAY, type Asset, type DayPrices, type Tx } from '@/lib/types';
import { Input, Line, Pick, type FieldKit } from './fields';
import { Num } from './ui';

export interface Day { prices: DayPrices | null; loading: boolean }
/** Looks up the prices of the chosen date. Answers for a date that has since been changed are dropped. */
export function useDay(date: string | undefined, wanted: boolean, today: string): Day {
  const [got, setGot] = useState<{ date: string; prices: DayPrices | null } | null>(null), ask = wanted && !!date && date >= FIRST_DAY && date <= today;
  useEffect(() => {
    if (!ask) return;
    let current = true;
    const timer = setTimeout(() => pricesOn(date).catch(() => null).then(prices => { if (current) setGot({ date: date!, prices }); }), 250);
    return () => { current = false; clearTimeout(timer); };
  }, [date, ask]);
  const answered = ask && got?.date === date;
  return { prices: answered ? got!.prices : null, loading: ask && !answered };
}

type Kind = Some<Asset, 'category' | 'fineness' | 'currency' | 'unit'>;
type Some<T, K extends keyof T> = { [P in K]: T[P] };

/** What was paid, when, and for gold and silver how much of it was the making charge. */
export function PurchaseFields({ kit, asset, day, f, before, part }: { kit: FieldKit; asset: Kind; day: Day; f: Fmt; before?: Tx; /** Only some of the questions, for a form that asks them one at a time. */ part?: 'when' | 'paid' | 'more' }) {
  const asks = (p: typeof part) => !part || part === p;
  const { v, t } = kit, metal = asset.unit === 'gram', gift = v.gift === 'yes', on = v.acquiredOn, lang = f.view.lang, read = (k: string) => readNumber(v[k]) || null;
  const found = priceOn(asset, day.prices) ?? (before?.daySource && !day.loading ? before.dayPrice : null), quantity = read('quantity'), dayPrice = metal ? read('dayPrice') ?? found : null;
  const plain = (x: string) => digits(x, 2, true).replace(/,/g, ''), filled: Values = {};
  if (metal && found) filled.dayPrice = plain(found);
  const worth = gift && dayPrice && quantity ? purchase({ cost: '1', quantity, gift, making: null, dayPrice })!.metal : null;
  if (worth) filled.cost = plain(worth.toFixed());
  const cost = read('cost'), split = metal && !gift && cost && quantity ? purchase({ cost, quantity, gift, making: null, dayPrice }) : null;
  if (split?.making) filled.making = plain(split.making.toFixed());
  const own = v.making && !gift && cost && quantity ? purchase({ cost, quantity, gift, making: read('making'), dayPrice }) : null, making = own?.making ?? split?.making;
  if (own?.making && own.metal?.gt(0) && Number(quantity) > 0) filled.dayPrice = plain(own.metal.div(quantity!).toFixed());
  // An answer that was worked out shows in its box until the person writes over it.
  const shown: FieldKit = { ...kit, v: { ...filled, ...v } };
  const source = !v.dayPrice && own?.making ? t(['محسوب من المصنعية اللي كتبتها.', 'Worked out from the making charge you entered.']) : !on ? t(['اختار التاريخ وهنجيبه لك.', 'Choose the date and we’ll look it up.']) : day.loading ? t(['بندوّر على سعر اليوم ده…', 'Looking up that day’s price…'])
    : v.dayPrice ? t(['السعر اللي كتبته أنت.', 'The price you entered.']) : found ? t(['تقدير من السعر العالمي يوم الشرا. لو معاك الفاتورة، اكتب السعر اللي فيها.', 'Estimated from that day’s world price. If you have the receipt, enter its price.'])
    : on < FIRST_DAY ? t([`الأسعار القديمة عندنا بتبدأ من ${dateText(FIRST_DAY, 'ar')}. اكتبه من الفاتورة لو معاك.`, `Our past prices start on ${dateText(FIRST_DAY, 'en')}. Enter it from the receipt if you have it.`])
    : t(['مالقيناش سعر لليوم ده. اكتبه من الفاتورة لو معاك.', 'No price was found for that day. Enter it from the receipt if you have it.']);
  const rate = asset.category === 'cash' ? found : null;
  return <>
    {asks('when') ? <><Pick k="gift" kit={kit} label={['جالك إزاي؟', 'How did you get it?']} options={[['no', t(['اشتريته', 'I bought it'])], ['yes', t(['هدية أو ورث', 'Gift or inheritance'])]]} />
    <Input k="acquiredOn" kit={kit} kind="date" label={gift ? ['جالك يوم إيه؟', 'When did you get it?'] : metal ? ['تاريخ الشراء', 'Purchase date'] : ['تاريخ الشراء (اختياري)', 'Purchase date (optional)']} /></> : null}
    {asks('paid') ? <Input k="cost" kit={shown} label={gift ? ['كان يسوى كام وقتها؟', 'What was it worth then?'] : ['دفعت فيه كام؟', 'What did you pay?']}
      hint={<>{gift ? t(['الإجمالي بالجنيه. هنحسب المكسب من القيمة دي.', 'The total, in pounds. Gains are counted from this value.']) : metal ? t(['الإجمالي بالجنيه، بالمصنعية.', 'The total in pounds, making charge included.']) : asset.unit === 'own' ? t(['بالجنيه، وعن نصيبك أنت بس.', 'In pounds, for your share only.']) : t(['الإجمالي بالجنيه.', 'The total, in pounds.'])}
        {rate ? <> {t([`سعر ال${CURRENCY[asset.currency][0]} يوم الشرا كان حوالي`, `One ${CURRENCY[asset.currency][1]} was about`])} <Num>{f.price(rate)}</Num>{t(['.', ' pounds that day.'])}</> : null}</>} /> : null}
    {metal && asks('more') ? <>
      <Input k="dayPrice" kit={shown} full={gift} label={['سعر الجرام يومها بالجنيه', 'Price per gram that day, in pounds']} hint={source} />
      {gift ? null : <Input k="making" kit={shown} label={['المصنعية كلها بالجنيه', 'Whole making charge, in pounds']}
        hint={<>{v.making ? t(['المصنعية اللي كتبتها أنت.', 'The charge you entered.']) : making ? t(['محسوبة: اللي دفعته ناقص سعر الدهب يومها. عدّلها لو عارفها.', 'Worked out: what you paid less the metal’s price. Change it if you know it.']) : t(['لو عارفها اكتبها، أو سيبها وهنحسبها.', 'Enter it if you know it, or leave it and we’ll work it out.'])}
          {making && quantity && Number(quantity) > 0 ? <> {t(['للجرام:', 'Per gram:'])} <Num>{f.price(making.div(quantity).toDecimalPlaces(2))}</Num></> : null}</>} />}
    </> : null}
    {metal && part !== 'when' ? <>
      {split?.short && !v.making ? <div className="note warn full"><span>{shortText(split, f)}</span></div> : null}
    </> : null}
  </>;
}
const shortText = (p: Purchase, f: Fmt) => f.t([`اللي دفعته أقل من سعر المعدن نفسه يومها، وهو حوالي ${f.price(p.metal!)} جنيه، فمش هنقدر نحسب المصنعية. راجع العيار والوزن والتاريخ، أو اكتب سعر الجرام من الفاتورة.`,
  `You paid less than the metal alone was worth that day, about ${f.price(p.metal!)} pounds, so the making charge can’t be worked out. Check the purity, weight and date, or enter the price per gram from the receipt.`]);

/** The purchase, line by line: the metal then and the making charge. */
export function PurchaseLines({ x, f }: { x: Tx; f: Fmt }) {
  const p = purchase(x), { t } = f;
  if (!p || (!p.metal && !p.making)) return null;
  const about = t([' (تقدير)', ' (estimate)']);
  return <>
    {p.metal && !x.gift ? <Line t={t} k={['قيمة المعدن يوم الشرا', 'Metal value when bought']}><Num>{f.whole(p.metal)}</Num>{x.making === null && x.daySource ? about : ''}</Line> : null}
    {p.making ? <Line t={t} k={['المصنعية', 'Making charge']}><Num>{f.whole(p.making)}</Num>{p.worked && x.daySource ? about : ''}</Line> : null}
  </>;
}
