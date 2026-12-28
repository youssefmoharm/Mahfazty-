import 'server-only';
import type { Asset, DayPrices, Liability, Market, MarketSymbol, Portfolio, Snapshot, Tx } from '@/lib/types';
import type { Certificate, Circle, Plans } from '@/lib/savings';
import type { Goal } from '@/lib/goals';
import { cairoDay } from '@/lib/i18n';
import type { Car, DebtPlan, Lease, Owed, Reminder, Schedule } from '@/lib/schedule';
import { BLANK, readMix, type Checkup } from '@/lib/checkup';
import type { Challenge } from '@/lib/challenges';
import { readItems, type Plan } from '@/lib/plans';
import { DEFAULTS, type ZakatRules } from '@/lib/zakat';
import type { Query } from './db';

const iso = (x: Date | null) => (x ? x.toISOString() : null);

export async function loadPortfolio(q: Query, userId: string): Promise<Portfolio> {
  const assets = await q('select * from app.assets where user_id = $1 order by created_at, id', [userId]);
  const liabilities = await q('select * from app.liabilities where user_id = $1 order by created_at, id', [userId]);
  const txs = await q('select * from app.transactions where user_id = $1 order by occurred_on, seq', [userId]);
  return {
    assets: assets.rows.map((a): Asset => ({ id: a.id, category: a.category, name: a.name, unit: a.unit, currency: a.currency, fineness: a.fineness, form: a.form, kind: a.kind, location: a.location, acquiredOn: a.acquired_on, priceMode: a.price_mode })),
    liabilities: liabilities.rows.map((l): Liability => ({ id: l.id, name: l.name, currency: l.currency })),
    transactions: txs.rows.map((x): Tx => ({
      id: x.id, seq: Number(x.seq), type: x.type, date: x.occurred_on, assetId: x.asset_id, toAssetId: x.to_asset_id, accountId: x.account_id, liabilityId: x.liability_id,
      quantity: x.quantity, amount: x.amount, currency: x.currency, rate: x.rate, price: x.price, cost: x.cost, gift: x.gift, making: x.making, dayPrice: x.day_price, daySource: x.day_source, fee: x.fee, memo: x.memo,
      createdAt: iso(x.created_at)!, deletedAt: iso(x.deleted_at), edits: x.version - 1,
    })),
  };
}

/** The newest stored price of each symbol. */
export async function loadMarket(q: Query): Promise<Market> {
  const { rows } = await q<{ symbol: MarketSymbol; price: string; source: string; observed_at: Date }>('select distinct on (symbol) symbol, price, source, observed_at from app.market_prices order by symbol, observed_at desc, id desc');
  return Object.fromEntries(rows.map(r => [r.symbol, { price: r.price, source: r.source, observedAt: r.observed_at.toISOString() }]));
}

export async function loadSnapshots(q: Query, userId: string): Promise<Snapshot[]> {
  const { rows } = await q('select * from app.snapshots where user_id = $1 order by on_date', [userId]);
  return rows.map((s): Snapshot => ({ date: s.on_date, netWorth: s.net_worth, totalAssets: s.total_assets, totalLiabilities: s.total_liabilities, contributed: s.contributed, categories: s.categories, prices: s.prices, missing: s.missing }));
}

export async function addAsset(q: Query, userId: string, a: Asset) {
  await q(`insert into app.assets (id, user_id, category, name, unit, currency, fineness, form, kind, location, acquired_on, price_mode) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [a.id, userId, a.category, a.name, a.unit, a.currency, a.fineness, a.form, a.kind, a.location, a.acquiredOn, a.priceMode]);
}
const VALUES = (x: Tx) => [x.date, x.assetId, x.toAssetId, x.accountId, x.liabilityId, x.quantity, x.amount, x.currency, x.rate, x.price, x.cost, x.fee, x.memo, x.gift, x.making, x.dayPrice, x.daySource];
export async function addTx(q: Query, userId: string, x: Tx) {
  await q(`insert into app.transactions (occurred_on, asset_id, to_asset_id, account_id, liability_id, quantity, amount, currency, rate, price, cost, fee, memo, gift, making, day_price, day_source, id, user_id, type)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)`, [...VALUES(x), x.id, userId, x.type]);
}
export async function changeTx(q: Query, userId: string, x: Tx) {
  await q(`update app.transactions set occurred_on = $1, asset_id = $2, to_asset_id = $3, account_id = $4, liability_id = $5, quantity = $6, amount = $7, currency = $8, rate = $9,
    price = $10, cost = $11, fee = $12, memo = $13, gift = $14, making = $15, day_price = $16, day_source = $17 where id = $18 and user_id = $19`, [...VALUES(x), x.id, userId]);
}

/** Every stored past day, oldest first, for the charts. */
export async function loadDays(q: Query, from: string): Promise<Map<string, DayPrices['prices']>> {
  const { rows } = await q<{ on_date: string; prices: DayPrices['prices'] }>('select on_date, jsonb_object_agg(symbol, price::text) as prices from app.day_prices where on_date >= $1 group by on_date order by on_date', [from]);
  return new Map(rows.map(r => [r.on_date, r.prices]));
}
/** The latest price the same source gave at least a day before the newest one, so a change is the market's and not a difference between sources. */
export async function loadBefore(q: Query): Promise<Partial<Record<MarketSymbol, { price: string; observedAt: string }>>> {
  const { rows } = await q<{ symbol: MarketSymbol; price: string; observed_at: Date }>(`with last as (select distinct on (symbol) symbol, source, observed_at from app.market_prices order by symbol, observed_at desc, id desc)
    select distinct on (p.symbol) p.symbol, p.price, p.observed_at from app.market_prices p join last l on l.symbol = p.symbol and l.source = p.source
    where p.observed_at <= l.observed_at - interval '20 hours' and p.observed_at > l.observed_at - interval '4 days' order by p.symbol, p.observed_at desc`);
  return Object.fromEntries(rows.map(r => [r.symbol, { price: r.price, observedAt: r.observed_at.toISOString() }]));
}

export async function loadPlans(q: Query, userId: string): Promise<Plans> {
  const certificates = await q('select * from app.certificates where user_id = $1 order by ends_on, asset_id', [userId]), circles = await q('select * from app.circles where user_id = $1 order by starts_on, asset_id', [userId]);
  return {
    certificates: certificates.rows.map((c): Certificate => ({ assetId: c.asset_id, rates: c.rates.map(String), pays: c.pays, startsOn: c.starts_on, endsOn: c.ends_on })),
    circles: circles.rows.map((c): Circle => ({ assetId: c.asset_id, liabilityId: c.liability_id, installment: c.installment, every: c.every, members: c.members, turn: c.turn, startsOn: c.starts_on, paidBefore: c.paid_before, receivedBefore: c.received_before })),
  };
}

export async function loadZakat(q: Query, userId: string): Promise<ZakatRules> {
  const r = (await q('select * from app.zakat where user_id = $1', [userId])).rows[0];
  return r ? { nisab: r.nisab, year: r.year, jewellery: r.jewellery, savings: r.savings, debts: r.debts, dates: r.dates, since: r.since, picks: r.picks } : DEFAULTS;
}

export async function loadGoals(q: Query, userId: string): Promise<Goal[]> {
  return (await q('select id, name, target, currency, due_on, assets from app.goals where user_id = $1 order by created_at, id', [userId])).rows.map(r => ({ id: r.id, name: r.name, target: r.target, currency: r.currency, dueOn: r.due_on, assets: r.assets }));
}

export async function loadSchedule(q: Query, userId: string): Promise<Schedule> {
  const debts = await q('select * from app.debt_plans where user_id = $1 order by created_at, liability_id', [userId]), leases = await q('select * from app.leases where user_id = $1 order by created_at, asset_id', [userId]), reminders = await q('select * from app.reminders where user_id = $1 order by on_date, id', [userId]);
  return {
    debts: debts.rows.map((d): DebtPlan => ({ liabilityId: d.liability_id, installment: d.installment, rate: d.rate, earlyFee: d.early_fee, startsOn: d.starts_on })),
    leases: leases.rows.map((l): Lease => ({ assetId: l.asset_id, rent: l.rent, every: l.every, increase: l.increase, startsOn: l.starts_on, endsOn: l.ends_on, createdOn: cairoDay(l.created_at) })),
    reminders: reminders.rows.map((r): Reminder => ({ id: r.id, title: r.title, onDate: r.on_date, every: r.every, amount: r.amount, doneUntil: r.done_until })),
    owed: (await q('select asset_id, due_on from app.owed where user_id = $1 order by due_on nulls last, asset_id', [userId])).rows.map((o): Owed => ({ assetId: o.asset_id, dueOn: o.due_on })),
    cars: (await q('select * from app.cars where user_id = $1 order by created_at, asset_id', [userId])).rows.map((c): Car => ({ assetId: c.asset_id, licenceOn: c.licence_on, insuranceOn: c.insurance_on, servicedOn: c.serviced_on, serviceEvery: c.service_every })),
    plans: await loadPlanners(q, userId),
  };
}

export async function loadCheckup(q: Query, userId: string): Promise<Checkup> {
  const r = (await q('select * from app.checkup where user_id = $1', [userId])).rows[0];
  return r ? { monthly: r.monthly, months: r.months, mix: readMix(r.mix), drift: r.drift } : BLANK;
}
/** Weddings, schools and seasons. `loadPlans` is about certificates and circles. */
export async function loadPlanners(q: Query, userId: string): Promise<Plan[]> {
  return (await q('select * from app.plans where user_id = $1 order by created_at, id', [userId])).rows.map((p): Plan => ({ id: p.id, kind: p.kind, name: p.name, dueOn: p.due_on, saved: p.saved, mine: p.mine, items: readItems(p.items) }));
}
export async function loadChallenges(q: Query, userId: string): Promise<Challenge[]> {
  return (await q('select * from app.challenges where user_id = $1 order by created_at desc, id', [userId])).rows.map((c): Challenge => ({ id: c.id, name: c.name, amount: c.amount, grows: c.grows, weeks: c.weeks, startsOn: c.starts_on, done: c.done }));
}
