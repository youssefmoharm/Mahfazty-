-- How a debt is paid back: the same amount every month, with a yearly rate on what is left (0 when the installments already hold the interest).
create table app.debt_plans (
  liability_id uuid primary key references app.liabilities on delete cascade,
  user_id uuid not null references app.profiles on delete cascade,
  installment numeric(16,2) not null check (installment > 0),
  rate numeric(7,4) not null default 0 check (rate between 0 and 200),
  early_fee numeric(6,3) not null default 0 check (early_fee between 0 and 100),
  starts_on date not null check (starts_on >= '1950-01-01'),
  created_at timestamptz not null default now()
);
-- Rent agreed for a property. What was really received is recorded as a transaction.
create table app.leases (
  asset_id uuid primary key references app.assets on delete cascade,
  user_id uuid not null references app.profiles on delete cascade,
  rent numeric(16,2) not null check (rent > 0),
  every smallint not null check (every in (1, 3, 6, 12)),
  increase numeric(6,3) not null default 0 check (increase between 0 and 100),
  starts_on date not null check (starts_on >= '1950-01-01'),
  ends_on date check (ends_on > starts_on),
  created_at timestamptz not null default now()
);
-- Dates the person added to the calendar themselves.
create table app.reminders (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  title text not null check (length(title) between 1 and 80),
  on_date date not null check (on_date >= '2000-01-01'),
  every smallint not null check (every in (0, 1, 3, 6, 12)),
  amount numeric(16,2) check (amount > 0),
  -- Dates up to this one are dealt with.
  done_until date,
  created_at timestamptz not null default now()
);
-- One row for each file brought in, so that it can be taken back.
create table app.imports (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  assets uuid[] not null check (cardinality(assets) between 1 and 300),
  created_at timestamptz not null default now()
);
-- Where the papers of each asset are, and what the person wants their family to know. Read by its owner only.
create table app.legacy (
  user_id uuid primary key references app.profiles on delete cascade,
  notes text not null default '' check (length(notes) <= 3000),
  people text not null default '' check (length(people) <= 1000),
  papers jsonb not null default '{}' check (jsonb_typeof(papers) = 'object' and length(papers::text) < 100000),
  updated_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['debt_plans', 'leases', 'reminders', 'imports', 'legacy'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('create policy own on app.%I to mahfazty_app using (user_id = app.person()) with check (user_id = app.person())', t);
    execute format('grant select, insert, update, delete on app.%I to mahfazty_app', t);
    if t <> 'legacy' then execute format('create index on app.%I (user_id)', t); end if;
  end loop;
end $$;
-- A plan can only point at the person's own debt or property.
create function app.own_target() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'leases' then
    if not exists (select from app.assets where id = new.asset_id and user_id = new.user_id and category = 'real_estate') then raise exception 'not a property of this person'; end if;
  elsif not exists (select from app.liabilities where id = new.liability_id and user_id = new.user_id) then raise exception 'not a debt of this person'; end if;
  return new;
end $$;
create trigger own_target before insert or update on app.leases for each row execute function app.own_target();
create trigger own_target before insert or update on app.debt_plans for each row execute function app.own_target();

create or replace function app.dump_tables() returns table (table_name text, sorted text) language sql immutable set search_path = '' as $$
  values ('profiles', 'user_id'), ('assets', 'id'), ('liabilities', 'id'), ('certificates', 'asset_id'), ('circles', 'asset_id'), ('transactions', 'seq'), ('transaction_revisions', 'transaction_id, version'),
    ('market_prices', 'id'), ('day_prices', 'on_date, symbol'), ('snapshots', 'user_id, on_date'), ('zakat', 'user_id'), ('goals', 'id'), ('photos', 'id'), ('photo_trash', 'photo_id'), ('price_alerts', 'id'),
    ('inflation', 'source, month'), ('assistant', 'user_id'), ('admitted', 'email'), ('shares', 'id'), ('chats', 'id'), ('chat_messages', 'id'), ('memories', 'id'), ('debt_plans', 'liability_id'), ('leases', 'asset_id'), ('reminders', 'id'), ('imports', 'id'), ('legacy', 'user_id')
$$;
