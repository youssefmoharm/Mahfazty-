-- Mahfazty, first release.
--
-- Three roles touch these tables:
--   the owner      runs migrations only.
--   mahfazty_app   serves signed-in people. Row-level security limits it to the person named in app.user_id.
--   mahfazty_jobs  stores market prices and daily snapshots. It cannot change anyone's records.
-- Both are created here without a password; see docs/setup.md. Create them with SQL and not in the Neon
-- console, because roles made in the console can bypass row-level security.

do $$ begin
  if not exists (select from pg_roles where rolname = 'mahfazty_app') then create role mahfazty_app nologin; end if;
  if not exists (select from pg_roles where rolname = 'mahfazty_jobs') then create role mahfazty_jobs nologin; end if;
end $$;

create schema app;
revoke all on schema public from public;
grant usage on schema app to mahfazty_app, mahfazty_jobs;

-- The signed-in person, set by the server for one database transaction at a time. Unset means nobody, so no rows.
create function app.person() returns uuid language sql stable
  as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

create table app.profiles (
  user_id uuid primary key,
  display_name text not null default '' check (length(display_name) <= 60),
  language text not null default 'ar' check (language in ('ar', 'en')),
  theme text not null default 'dark' check (theme in ('system', 'light', 'dark')),
  base_currency text not null default 'EGP' check (base_currency in ('EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD')),
  hide_amounts boolean not null default false,
  -- What the person agreed to, word for word, and when.
  consent_text text not null check (length(consent_text) between 20 and 4000),
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table app.assets (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  category text not null check (category in ('real_estate', 'gold', 'silver', 'stocks', 'funds', 'cash', 'other')),
  name text not null check (length(btrim(name)) between 1 and 60),
  unit text not null check (unit in ('gram', 'share', 'unit', 'own', 'money')),
  currency text not null check (currency in ('EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD')),
  -- Metal purity in thousandths: 875 is 21K.
  fineness numeric(7, 3) check (fineness > 0 and fineness <= 1000),
  form text check (form in ('bars', 'coins', 'jewellery', 'home', 'shop', 'land', 'other')),
  kind text check (length(kind) <= 60),
  location text check (length(location) <= 60),
  acquired_on date,
  price_mode text not null check (price_mode in ('market', 'manual')),
  created_at timestamptz not null default now(),
  -- Lets other tables insist that an asset and the row pointing at it belong to the same person.
  unique (id, user_id),
  check ((category in ('gold', 'silver')) = (fineness is not null)),
  check ((category = 'cash') = (unit = 'money')),
  check (price_mode = 'manual' or category in ('gold', 'silver', 'cash'))
);
create index on app.assets (user_id);

create table app.liabilities (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  currency text not null check (currency in ('EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD')),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index on app.liabilities (user_id);

create table app.transactions (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  seq bigint generated always as identity,
  type text not null check (type in ('open', 'buy', 'sell', 'deposit', 'withdraw', 'transfer', 'dividend', 'interest', 'fee', 'value', 'borrow', 'repay')),
  occurred_on date not null check (occurred_on >= '1950-01-01'),
  asset_id uuid,
  to_asset_id uuid,
  account_id uuid,
  liability_id uuid,
  quantity numeric(20, 6) check (quantity > 0),
  amount numeric(18, 2) check (amount > 0),
  currency text not null default 'EGP' check (currency in ('EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD')),
  rate numeric(18, 6) not null default 1 check (rate > 0),
  price numeric(20, 6) check (price > 0),
  cost numeric(18, 2) check (cost > 0),
  fee numeric(18, 2) check (fee > 0),
  memo text check (length(memo) <= 200),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1,
  foreign key (asset_id, user_id) references app.assets (id, user_id) on delete cascade,
  foreign key (to_asset_id, user_id) references app.assets (id, user_id) on delete cascade,
  foreign key (account_id, user_id) references app.assets (id, user_id) on delete cascade,
  foreign key (liability_id, user_id) references app.liabilities (id, user_id) on delete cascade,
  check (currency <> 'EGP' or rate = 1),
  check (case when type in ('borrow', 'repay') then liability_id is not null and asset_id is null else asset_id is not null and liability_id is null end),
  check (case when type in ('open', 'buy', 'sell') then quantity is not null else quantity is null end),
  check (case when type in ('open', 'value') then price is not null and amount is null else price is null and amount is not null end),
  check ((type = 'transfer') = (to_asset_id is not null) and (to_asset_id is null or to_asset_id is distinct from asset_id)),
  check (cost is null or type = 'open'),
  check (fee is null or type in ('buy', 'sell', 'repay')),
  check (account_id is null or type in ('buy', 'sell', 'dividend', 'interest', 'fee', 'borrow', 'repay'))
);
create index on app.transactions (user_id, occurred_on, seq);

-- What a transaction said before each change. Written by the database itself, so no code path can skip it.
create table app.transaction_revisions (
  transaction_id uuid not null references app.transactions on delete cascade,
  version integer not null,
  user_id uuid not null,
  before jsonb not null,
  changed_at timestamptz not null default now(),
  primary key (transaction_id, version)
);
create index on app.transaction_revisions (user_id);

create function app.keep_revision() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into app.transaction_revisions (transaction_id, version, user_id, before) values (old.id, old.version, old.user_id, to_jsonb(old));
  new.version := old.version + 1;
  return new;
end $$;
revoke all on function app.keep_revision() from public;
create trigger keep_revision before update on app.transactions for each row execute function app.keep_revision();

-- Prices are added and never replaced, so a value can always be traced to a source and a time.
create table app.market_prices (
  id bigint generated always as identity primary key,
  -- gold and silver: pounds per gram of pure metal. Currencies: pounds per unit.
  symbol text not null check (symbol in ('gold', 'silver', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD')),
  price numeric(20, 6) not null check (price > 0),
  source text not null,
  observed_at timestamptz not null,
  received_at timestamptz not null default now(),
  unique (symbol, source, observed_at)
);
create index on app.market_prices (symbol, observed_at desc);

create table app.snapshots (
  user_id uuid not null references app.profiles on delete cascade,
  on_date date not null,
  net_worth numeric(20, 2) not null,
  total_assets numeric(20, 2) not null,
  total_liabilities numeric(20, 2) not null,
  contributed numeric(20, 2) not null,
  categories jsonb not null,
  prices jsonb not null,
  missing jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, on_date),
  check (net_worth = total_assets - total_liabilities)
);

alter table app.profiles enable row level security;
alter table app.assets enable row level security;
alter table app.liabilities enable row level security;
alter table app.transactions enable row level security;
alter table app.transaction_revisions enable row level security;
alter table app.market_prices enable row level security;
alter table app.snapshots enable row level security;

create policy own on app.profiles to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
create policy own on app.assets to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
create policy own on app.liabilities to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
create policy own on app.transactions to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
create policy own on app.transaction_revisions for select to mahfazty_app using (user_id = app.person());
create policy own on app.snapshots for select to mahfazty_app using (user_id = app.person());
create policy everyone on app.market_prices for select to mahfazty_app using (true);

-- Deleting a profile deletes everything the person has. Nothing else can be deleted, and snapshots and revisions cannot be edited.
grant select, insert, delete on app.profiles to mahfazty_app;
grant update (display_name, language, theme, base_currency, hide_amounts) on app.profiles to mahfazty_app;
grant select, insert on app.assets, app.liabilities, app.transactions to mahfazty_app;
grant update (name, price_mode, location, kind) on app.assets to mahfazty_app;
grant update (name) on app.liabilities to mahfazty_app;
grant update (occurred_on, asset_id, to_asset_id, account_id, liability_id, quantity, amount, currency, rate, price, cost, fee, memo, deleted_at) on app.transactions to mahfazty_app;
grant select on app.transaction_revisions, app.snapshots, app.market_prices to mahfazty_app;

create policy jobs_read on app.profiles for select to mahfazty_jobs using (true);
create policy jobs_read on app.assets for select to mahfazty_jobs using (true);
create policy jobs_read on app.liabilities for select to mahfazty_jobs using (true);
create policy jobs_read on app.transactions for select to mahfazty_jobs using (true);
create policy jobs_read on app.snapshots for select to mahfazty_jobs using (true);
create policy jobs_add on app.snapshots for insert to mahfazty_jobs with check (true);
create policy jobs_read on app.market_prices for select to mahfazty_jobs using (true);
create policy jobs_add on app.market_prices for insert to mahfazty_jobs with check (true);
-- The job needs to know who exists, not who they are.
grant select (user_id) on app.profiles to mahfazty_jobs;
grant select on app.assets, app.liabilities, app.transactions, app.snapshots, app.market_prices to mahfazty_jobs;
grant insert on app.snapshots, app.market_prices to mahfazty_jobs;
