import 'server-only';
import { isReached, priceMail, priceNow } from '@/lib/price-alerts';
import { asJob } from './db';
import { canMail, mailError, openPost } from './mail';
import { SITE } from './site';
import { loadMarket } from './store/market';
import { claimMail, markReached, notReached, releaseMail, toMail, type Waiting } from './store/price-alerts';

/** Runs after prices change. An alert is marked once, and an email that failed is tried again for a day. */
export async function checkPriceAlerts(): Promise<{ reached: number; mailed: number }> {
  let reached = 0;
  const waiting = await asJob(async q => {
    const market = await loadMarket(q);
    for (const a of await notReached(q)) {
      const now = priceNow(a, market);
      if (now && isReached(a, now) && (await markReached(q, a.id, now.toDecimalPlaces(4).toFixed()))) reached++;
    }
    return canMail() ? toMail(q) : [];
  });
  return { reached, mailed: waiting.length ? await mailAll(waiting) : 0 };
}
async function mailAll(waiting: Waiting[]) {
  const post = openPost(); let mailed = 0;
  for (const a of waiting) try {
    if (!(await asJob(q => claimMail(q, a.id)))) continue;
    await post.send({ to: a.email!, ...priceMail(a, a.lang, SITE) }); mailed++;
  } catch (e) { console.error('A price alert was not emailed:', mailError(e)); await asJob(q => releaseMail(q, a.id)).catch(() => {}); }
  post.close();
  return mailed;
}
