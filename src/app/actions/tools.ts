'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isId, type Errors } from '@/lib/entry';
import { readNumber } from '@/lib/format';
import { today, tr } from '@/lib/i18n';
import { CURRENCIES } from '@/lib/types';
import { D } from '@/lib/ledger';
import { FOLLOW, priceNow } from '@/lib/price-alerts';
import { byDefault, type ZakatRules } from '@/lib/zakat';
import { requirePerson } from '@/server/auth';
import { change, clean, refuse, type Result } from '@/server/change';
import { asPerson } from '@/server/db';
import { canMail } from '@/server/mail';
import * as goals from '@/server/store/goals';
import { removePhoto } from '@/server/store/photos';
import { loadPortfolio } from '@/server/store/portfolio';
import * as alerts from '@/server/store/price-alerts';
import { saveZakat as keepZakat } from '@/server/store/zakat';

const one = <T extends string>(x: FormDataEntryValue | null, list: readonly T[]): T => list.find(k => k === x) ?? list[0]!;

export async function saveZakat(f: FormData) {
  const { id } = await requirePerson(), since = String(f.get('since') ?? '');
  const r: ZakatRules = {
    nisab: one(f.get('nisab'), ['gold21', 'gold24', 'silver']), year: one(f.get('year'), ['lunar', 'solar']), jewellery: f.get('jewellery') === 'yes', savings: one(f.get('savings'), ['principal', 'income']),
    debts: f.get('debts') !== 'no', dates: one(f.get('dates'), ['each', 'together']), since: /^\d{4}-\d\d-\d\d$/.test(since) && !Number.isNaN(Date.parse(since)) && since >= '1950-01-01' && since <= today() ? since : null, picks: {},
  };
  const shown = f.getAll('shown').filter(isId), picked = new Set(f.getAll('pick'));
  await asPerson(id, async q => {
    // Only choices that go against the rules are kept, so changing a rule still reaches everything else.
    for (const a of (await loadPortfolio(q, id)).assets) if (shown.includes(a.id)) {
      const was = f.get(`was-${a.id}`) === 'yes', now = picked.has(a.id), usual = byDefault(a, r);
      const chosen = now !== was ? now : f.get(`own-${a.id}`) === 'yes' ? was : usual;
      if (chosen !== usual) r.picks[a.id] = chosen;
    }
    await keepZakat(q, id, r);
  });
  revalidatePath('/zakat'); redirect('/zakat');
}

/** Adds a goal, or changes one when it already exists. */
export async function saveGoal(raw: unknown, id: string, picked: unknown): Promise<Result> {
  const v = clean(raw), list = Array.isArray(picked) ? picked.filter(isId) : [];
  return change(async ({ q, userId, lang, portfolio }) => {
    if (!isId(id)) return refuse(lang, 'حدّث الصفحة وجرّب تاني.', 'Reload the page and try again.');
    const t = tr(lang), errors: Errors = {}, name = (v.name ?? '').trim(), n = readNumber(v.target), target = n && Number(n) > 0 && Number(n) < 1e13 ? n : null, due = v.dueOn || null, currency = CURRENCIES.find(c => c === v.currency);
    if (!name || name.length > 80) errors.name = t(['اكتب اسم للهدف، لحد 80 حرف.', 'Name the goal, in up to 80 characters.']);
    if (!target || !currency) errors.target = t(['اكتب مبلغ أكبر من صفر.', 'Enter an amount above zero.']);
    if (due && (!/^\d{4}-\d\d-\d\d$/.test(due) || Number.isNaN(Date.parse(due)) || due <= today() || due > '2100')) errors.dueOn = t(['اختار تاريخ جاي.', 'Choose a date in the future.']);
    if (Object.keys(errors).length) return { ok: false, errors };
    const known = await goals.hasGoal(q, id);
    if (!known && (await goals.countGoals(q)) >= 30) return refuse(lang, 'وصلت للحد الأقصى، 30 هدف. امسح هدف قديم الأول.', 'You have reached the limit of 30 goals. Delete an old one first.');
    const assets = portfolio.assets.filter(a => list.includes(a.id)).map(a => a.id).slice(0, 200), goal = { id, name, target: target!, currency: currency!, dueOn: due, assets };
    await (known ? goals.changeGoal : goals.addGoal)(q, userId, goal);
    return { ok: true, id };
  });
}
export async function deleteGoal(id: string): Promise<Result> {
  return change(async ({ q, lang }) => (isId(id) && (await goals.removeGoal(q, id)) ? { ok: true, id } : refuse(lang, 'الهدف ده مش موجود.', 'That goal is not there.')));
}
export async function deletePhoto(id: string): Promise<Result> {
  return change(async ({ q, lang }) => (isId(id) && (await removePhoto(q, id)) ? { ok: true, id } : refuse(lang, 'الصورة دي مش موجودة.', 'That photo is not there.')));
}

/** Remembers a price to wait for. Whether it has to rise or fall follows from where the price is now. */
export async function addPriceAlert(raw: unknown, id: string): Promise<Result> {
  const v = clean(raw), { email } = await requirePerson();
  return change(async ({ q, userId, lang, market }) => {
    const t = tr(lang), what = FOLLOW.find(x => x.k === v.what), n = readNumber(v.price), now = what && priceNow(what, market);
    if (!isId(id) || !what) return refuse(lang, 'حدّث الصفحة وجرّب تاني.', 'Reload the page and try again.');
    if (!now) return { ok: false, errors: { what: t(['مفيش سعر ليه دلوقتي.', 'There is no price for this right now.']) } };
    if (!n || Number(n) <= 0 || Number(n) > 1e9) return { ok: false, errors: { price: t(['اكتب سعر أكبر من صفر.', 'Enter a price above zero.']) } };
    if (now.toDecimalPlaces(4).eq(new D(n).toDecimalPlaces(4))) return { ok: false, errors: { price: t(['ده السعر دلوقتي. اكتب سعر أعلى أو أقل.', 'That is the price right now. Enter a higher or lower one.']) } };
    if ((await alerts.countPriceAlerts(q)) >= 20) return refuse(lang, 'وصلت لـ20 تنبيه. امسح واحد الأول.', 'You have 20 alerts already. Delete one first.');
    await alerts.addPriceAlert(q, userId, { id, symbol: what.symbol, fineness: what.fineness, price: new D(n).toDecimalPlaces(4).toFixed(), rises: now.lt(n), email: v.mail === 'yes' && canMail() ? email : null, lang });
    return { ok: true, id };
  });
}
export async function deletePriceAlert(id: string): Promise<Result> {
  return change(async ({ q, lang }) => (isId(id) && (await alerts.removePriceAlert(q, id)) ? { ok: true, id } : refuse(lang, 'التنبيه ده مش موجود.', 'That alert is not there.')));
}
