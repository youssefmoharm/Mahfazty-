-- What was paid for an asset, split for gold and silver into the metal's own value and the making charge.

alter table app.transactions
  -- Received as a gift or an inheritance: `cost` is then what it was worth on the day it arrived.
  add column gift boolean not null default false,
  -- The making charge in pounds, only when the person entered it. Otherwise it is worked out from day_price.
  add column making numeric(18, 2) check (making >= 0),
  -- Pounds per gram, at the asset's own purity, on the day it was bought.
  add column day_price numeric(20, 6) check (day_price > 0),
  -- Who published day_price; null when the person entered it.
  add column day_source text check (length(day_source) <= 60),
  add check (type = 'open' or (not gift and making is null and day_price is null)),
  add check (making is null or (not gift and cost is not null and making < cost)),
  add check (day_source is null or day_price is not null);
grant update (gift, making, day_price, day_source) on app.transactions to mahfazty_app;
grant update (acquired_on) on app.assets to mahfazty_app;

-- Prices of past days, looked up when someone enters a purchase date. Kept apart from market_prices,
-- because these are never used to value anything today.
create table app.day_prices (
  on_date date not null,
  -- gold and silver: pounds per gram of pure metal. Currencies: pounds per unit.
  symbol text not null check (symbol in ('gold', 'silver', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD')),
  price numeric(20, 6) not null check (price > 0),
  source text not null,
  received_at timestamptz not null default now(),
  primary key (on_date, symbol)
);
alter table app.day_prices enable row level security;
create policy jobs_read on app.day_prices for select to mahfazty_jobs using (true);
create policy jobs_add on app.day_prices for insert to mahfazty_jobs with check (true);
grant select, insert on app.day_prices to mahfazty_jobs;
