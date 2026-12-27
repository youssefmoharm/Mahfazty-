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
import { canMail } from '@/server/price-alerts';
import { loadPortfolio } from '@/server/records';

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
    await q(`insert into app.zakat (user_id, nisab, year, jewellery, savings, debts, dates, since, picks) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      on conflict (user_id) do update set nisab = $2, year = $3, jewellery = $4, savings = $5, debts = $6, dates = $7, since = $8, picks = $9`, [id, r.nisab, r.year, r.jewellery, r.savings, r.debts, r.dates, r.since, JSON.stringify(r.picks)]);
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
    const known = (await q('select 1 from app.goals where id = $1', [id])).rowCount;
    if (!known && Number((await q('select count(*) as n from app.goals')).rows[0]!.n) >= 30) return refuse(lang, 'وصلت للحد الأقصى، 30 هدف. امسح هدف قديم الأول.', 'You have reached the limit of 30 goals. Delete an old one first.');
    const assets = portfolio.assets.filter(a => list.includes(a.id)).map(a => a.id).slice(0, 200);
    await q(known ? 'update app.goals set name = $3, target = $4, currency = $5, due_on = $6, assets = $7 where id = $1 and user_id = $2' : 'insert into app.goals (id, user_id, name, target, currency, due_on, assets) values ($1, $2, $3, $4, $5, $6, $7)', [id, userId, name, target, currency, due, assets]);
    return { ok: true, id };
  });
}
export async function deleteGoal(id: string): Promise<Result> {
  return change(async ({ q, lang }) => (isId(id) && (await q('delete from app.goals where id = $1', [id])).rowCount ? { ok: true, id } : refuse(lang, 'الهدف ده مش موجود.', 'That goal is not there.')));
}
export async function deletePhoto(id: string): Promise<Result> {
  return change(async ({ q, lang }) => (isId(id) && (await q('delete from app.photos where id = $1', [id])).rowCount ? { ok: true, id } : refuse(lang, 'الصورة دي مش موجودة.', 'That photo is not there.')));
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
    if (Number((await q('select count(*) as n from app.price_alerts')).rows[0]!.n) >= 20) return refuse(lang, 'وصلت لـ20 تنبيه. امسح واحد الأول.', 'You have 20 alerts already. Delete one first.');
    await q('insert into app.price_alerts (id, user_id, symbol, fineness, price, rises, email, lang) values ($1, $2, $3, $4, $5, $6, $7, $8)', [id, userId, what.symbol, what.fineness, new D(n).toDecimalPlaces(4).toFixed(), now.lt(n), v.mail === 'yes' && canMail() ? email : null, lang]);
    return { ok: true, id };
  });
}
export async function deletePriceAlert(id: string): Promise<Result> {
  return change(async ({ q, lang }) => (isId(id) && (await q('delete from app.price_alerts where id = $1', [id])).rowCount ? { ok: true, id } : refuse(lang, 'التنبيه ده مش موجود.', 'That alert is not there.')));
}
