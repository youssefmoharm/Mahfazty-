-- What the money check-up needs and the records do not say: what a month costs, how many months to keep, and the split the person wants.
create table app.checkup (
  user_id uuid primary key references app.profiles on delete cascade,
  monthly numeric(20, 2) check (monthly > 0),
  months integer not null default 6 check (months between 1 and 24),
  -- Whole percents by kind of asset, adding up to 100. Null until the person chooses one.
  mix jsonb check (mix is null or (jsonb_typeof(mix) = 'object' and length(mix::text) < 500)),
  drift integer not null default 5 check (drift between 1 and 50)
);

-- One planner for a wedding, school fees and the season of Ramadan and Eid.
create table app.plans (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  kind text not null check (kind in ('wedding', 'school', 'season')),
  name text not null check (length(btrim(name)) between 1 and 60),
  due_on date,
  -- Set aside so far. A plan never moves money by itself.
  saved numeric(20, 2) not null default 0 check (saved >= 0),
  -- Whose share the person is saving for.
  mine text not null default 'all' check (mine in ('all', 'groom', 'bride', 'groom_family', 'bride_family')),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and length(items::text) < 40000),
  created_at timestamptz not null default now()
);
create index on app.plans (user_id);

-- Money lent to someone is an asset of its own kind: an amount of money that comes back.
alter table app.assets
  drop constraint assets_category_check, add constraint assets_category_check check (category in ('real_estate', 'gold', 'silver', 'stocks', 'funds', 'cash', 'savings', 'lent', 'other')),
  drop constraint assets_money_check, add constraint assets_money_check check ((category in ('cash', 'savings', 'lent')) = (unit = 'money'));
create table app.owed (
  asset_id uuid primary key,
  user_id uuid not null,
  due_on date,
  created_at timestamptz not null default now(),
  foreign key (asset_id, user_id) references app.assets (id, user_id) on delete cascade
);
create index on app.owed (user_id);

-- The dates of a car. Its value and costs are in the transactions, like any other asset.
create table app.cars (
  asset_id uuid primary key,
  user_id uuid not null,
  licence_on date,
  insurance_on date,
  serviced_on date,
  -- Months between two services.
  service_every integer check (service_every between 1 and 36),
  created_at timestamptz not null default now(),
  check ((serviced_on is null) = (service_every is null)),
  foreign key (asset_id, user_id) references app.assets (id, user_id) on delete cascade
);
create index on app.cars (user_id);

create table app.challenges (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  amount numeric(20, 2) not null check (amount > 0),
  -- The same amount every week, or one more step each week.
  grows boolean not null default false,
  weeks integer not null check (weeks between 2 and 52),
  starts_on date not null,
  done integer[] not null default '{}' check (cardinality(done) <= 52),
  created_at timestamptz not null default now()
);
create index on app.challenges (user_id);

-- The chat a person linked to the Telegram bot. Codes are kept as hashes and work once, for a few minutes.
create table app.telegram (
  user_id uuid primary key references app.profiles on delete cascade,
  code_hash text unique check (length(code_hash) = 64),
  code_until timestamptz,
  chat_id bigint unique,
  linked_at timestamptz,
  -- What the person agreed to, word for word.
  consent_text text not null check (length(consent_text) between 20 and 4000),
  -- The one entry waiting for a tap on Save.
  draft jsonb check (draft is null or length(draft::text) < 4000),
  created_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['checkup', 'plans', 'owed', 'cars', 'challenges', 'telegram'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('create policy own on app.%I to mahfazty_app using (user_id = app.person()) with check (user_id = app.person())', t);
    execute format('grant select, insert, update, delete on app.%I to mahfazty_app', t);
  end loop;
end $$;

-- A message from Telegram arrives without a signed-in person. These two answer one question each, and nothing else can be read this way.
create function app.telegram_person(chat bigint) returns uuid language sql stable security definer set search_path = '' as $$
  select user_id from app.telegram where chat_id = chat
$$;
create function app.telegram_link(hash text, chat bigint) returns uuid language plpgsql security definer set search_path = '' as $$
declare who uuid; begin
  select user_id into who from app.telegram where code_hash = hash and code_until > now() for update;
  if who is null then return null; end if;
  -- One chat belongs to one person: the last one who linked it.
  update app.telegram set chat_id = null, linked_at = null, draft = null where chat_id = chat and user_id <> who;
  update app.telegram set chat_id = chat, linked_at = now(), code_hash = null, code_until = null, draft = null where user_id = who;
  return who;
end $$;
revoke all on function app.telegram_person(bigint), app.telegram_link(text, bigint) from public;
grant execute on function app.telegram_person(bigint), app.telegram_link(text, bigint) to mahfazty_app;

-- How often each page is opened, and on how many devices a week. Counts only: there is no person in this table, and nothing to trace one with.
create table app.usage (
  on_date date not null,
  feature text not null check (feature ~ '^[a-z-]{2,30}$'),
  opens integer not null default 0,
  devices integer not null default 0,
  primary key (on_date, feature)
);
alter table app.usage enable row level security;
create policy jobs on app.usage to mahfazty_jobs using (true) with check (true);
grant select, delete on app.usage to mahfazty_jobs;
create function app.count_use(what text, new_device boolean) returns void language sql security definer set search_path = '' as $$
  insert into app.usage (on_date, feature, opens, devices) values ((now() at time zone 'Africa/Cairo')::date, what, 1, case when new_device then 1 else 0 end)
  on conflict (on_date, feature) do update set opens = app.usage.opens + 1, devices = app.usage.devices + excluded.devices
$$;
revoke all on function app.count_use(text, boolean) from public;
grant execute on function app.count_use(text, boolean) to mahfazty_app;

create or replace function app.dump_tables() returns table (table_name text, sorted text) language sql immutable set search_path = '' as $$
  values ('profiles', 'user_id'), ('assets', 'id'), ('liabilities', 'id'), ('certificates', 'asset_id'), ('circles', 'asset_id'), ('transactions', 'seq'), ('transaction_revisions', 'transaction_id, version'),
    ('market_prices', 'id'), ('day_prices', 'on_date, symbol'), ('snapshots', 'user_id, on_date'), ('zakat', 'user_id'), ('goals', 'id'), ('photos', 'id'), ('photo_trash', 'photo_id'), ('price_alerts', 'id'),
    ('inflation', 'source, month'), ('assistant', 'user_id'), ('admitted', 'email'), ('shares', 'id'), ('chats', 'id'), ('chat_messages', 'id'), ('memories', 'id'), ('debt_plans', 'liability_id'), ('leases', 'asset_id'), ('reminders', 'id'), ('imports', 'id'), ('legacy', 'user_id'),
    ('second_factors', 'user_id'), ('recovery_codes', 'user_id, hash'), ('sessions', 'user_id, session_id'), ('feedback', 'id'),
    ('checkup', 'user_id'), ('plans', 'id'), ('owed', 'asset_id'), ('cars', 'asset_id'), ('challenges', 'id'), ('telegram', 'user_id'), ('usage', 'on_date, feature')
$$;
