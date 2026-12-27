-- How each person wants their zakat worked out, where scholars differ (no row means the defaults in src/lib/zakat.ts), and what they are saving for.
create table app.zakat (
  user_id uuid primary key references app.profiles on delete cascade,
  nisab text not null check (nisab in ('gold21', 'gold24', 'silver')),
  year text not null check (year in ('lunar', 'solar')),
  jewellery boolean not null,
  savings text not null check (savings in ('principal', 'income')),
  debts boolean not null,
  dates text not null check (dates in ('each', 'together')),
  since date check (since >= '1950-01-01'),
  -- Assets the person counts or leaves out against the default: {"asset id": true}.
  picks jsonb not null default '{}' check (jsonb_typeof(picks) = 'object' and length(picks::text) < 20000)
);
alter table app.zakat enable row level security;
create policy own on app.zakat to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
grant select, insert, update on app.zakat to mahfazty_app;

create table app.goals (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  name text not null check (length(name) between 1 and 80),
  target numeric(16,2) not null check (target > 0),
  currency text not null check (currency in ('EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD')),
  due_on date check (due_on >= '2000-01-01'),
  -- The person's own assets that count towards it. An asset cleared later simply stops counting.
  assets uuid[] not null default '{}' check (cardinality(assets) <= 200),
  created_at timestamptz not null default now()
);
create index goals_user on app.goals (user_id);
alter table app.goals enable row level security;
create policy own on app.goals to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
grant select, insert, update, delete on app.goals to mahfazty_app;

create or replace function app.dump_tables() returns table (table_name text, sorted text) language sql immutable set search_path = '' as $$
  values ('profiles', 'user_id'), ('assets', 'id'), ('liabilities', 'id'), ('certificates', 'asset_id'), ('circles', 'asset_id'), ('transactions', 'seq'), ('transaction_revisions', 'transaction_id, version'),
    ('market_prices', 'id'), ('day_prices', 'on_date, symbol'), ('snapshots', 'user_id, on_date'), ('zakat', 'user_id'), ('goals', 'id')
$$;
