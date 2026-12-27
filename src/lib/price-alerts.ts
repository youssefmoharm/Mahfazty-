// Prices people are waiting for. No database or sending here.
import { SYMBOL_NAME, type Alert } from './alerts';
import { digits } from './format';
import { PURITY, type Lang, type Pair } from './i18n';
import { D } from './ledger';
import type { Market, MarketSymbol } from './types';

export interface PriceAlert { id: string; symbol: MarketSymbol; fineness: string | null; price: string; rises: boolean; reachedAt: string | null; reachedPrice: string | null; email: string | null }
/** What can be followed, as the choice's value, symbol, purity and name. */
export const FOLLOW: { k: string; symbol: MarketSymbol; fineness: string | null; name: Pair }[] = [
  ...(['gold', 'silver'] as const).flatMap(s => PURITY[s].map(([fineness, n]) => ({ k: `${s}-${fineness}`, symbol: s, fineness, name: [`${SYMBOL_NAME[s][0]} ${n[0]}`, `${n[1]} ${SYMBOL_NAME[s][1].toLowerCase()}`] as Pair }))),
  ...(['USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD'] as const).map(s => ({ k: s, symbol: s, fineness: null, name: SYMBOL_NAME[s] })),
];
export const priceNow = (a: Pick<PriceAlert, 'symbol' | 'fineness'>, market: Market) => { const m = market[a.symbol]; return m ? new D(m.price).times(a.fineness ?? 1000).div(1000) : null; };
export const isReached = (a: PriceAlert, now: D) => (a.rises ? now.gte(a.price) : now.lte(a.price));
export const alertName = (a: Pick<PriceAlert, 'symbol' | 'fineness'>): Pair => FOLLOW.find(x => x.symbol === a.symbol && (x.fineness === null || new D(x.fineness).eq(a.fineness ?? 0)))?.name ?? SYMBOL_NAME[a.symbol];
export const pounds = (x: D | string) => digits(x, 2, true);

export const reachedAlerts = (list: PriceAlert[]): Alert[] => list.filter(a => a.reachedAt).map(a => {
  const n = alertName(a), p = pounds(a.reachedPrice!), target = pounds(a.price);
  return { key: `price-${a.id}`, tone: 'information', title: [`${n[0]} وصل ${p} جنيه`, `${n[1]} reached ${p} pounds`], text: [`كنت طالب نبلغك لما ${a.rises ? 'يطلع' : 'ينزل'} لـ ${target} جنيه.`, `You asked to know when it ${a.rises ? 'rose' : 'fell'} to ${target} pounds.`], href: '/price-alerts', action: ['شوف التنبيه', 'See the alert'] };
});

/** Holds no amounts of the person's own: an email can be read by others on the way. */
export function priceMail(a: PriceAlert, lang: Lang, site: string): { subject: string; text: string; html: string } {
  const i = lang === 'ar' ? 0 : 1, n = alertName(a)[i], p = pounds(a.reachedPrice!), target = pounds(a.price), link = `${site}/price-alerts`;
  const subject = [`${n} وصل ${p} جنيه`, `${n} reached ${p} pounds`][i]!, body = [`كنت طالب نبلغك لما ${a.rises ? 'يطلع' : 'ينزل'} لـ ${target} جنيه. السعر عالمي متحوّل للجنيه، والمحلات ممكن تختلف.`, `You asked to know when it ${a.rises ? 'rose' : 'fell'} to ${target} pounds. This is a world price in pounds, and shops may differ.`][i]!, open = ['افتح محفظتى', 'Open Mahfazty'][i]!, why = ['وصلك الإيميل ده لأنك طلبته. كل تنبيه بيتبعت مرة واحدة، وتقدر تمسحه من صفحة تنبيهات الأسعار.', 'You got this email because you asked for it. Each alert is sent once, and you can delete it on the price alerts page.'][i]!;
  return { subject, text: `${subject}\n\n${body}\n\n${open}: ${link}\n\n${why}`,
    html: `<!doctype html><html lang="${lang}" dir="${i ? 'ltr' : 'rtl'}"><body style="margin:0;background:#FDF8F3;padding:32px 16px;font-family:Tahoma,Arial,sans-serif;color:#1A1F23"><div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #E9DFD2;border-radius:12px;padding:28px"><p style="margin:0 0 20px;font-weight:bold;color:#0F4636">محفظتى</p><h1 style="font-size:22px;margin:0 0 12px">${subject}</h1><p style="line-height:1.7;margin:0 0 24px">${body}</p><p style="margin:0 0 24px"><a href="${link}" style="background:#0F4636;color:#F8F9F6;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block">${open}</a></p><p style="font-size:13px;line-height:1.6;color:#625F57;margin:0">${why}</p></div></body></html>` };
}
