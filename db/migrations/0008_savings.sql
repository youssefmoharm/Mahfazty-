-- Bank certificates and savings circles (gam'eya). Both are kinds of asset, and every pound still moves through app.transactions:
-- these two tables only hold the terms, so totals never depend on them.
alter table app.assets
  drop constraint assets_category_check, add constraint assets_category_check check (category in ('real_estate', 'gold', 'silver', 'stocks', 'funds', 'cash', 'savings', 'other')),
  drop constraint assets_form_check, add constraint assets_form_check check (form in ('bars', 'coins', 'jewellery', 'home', 'shop', 'land', 'other', 'certificate', 'circle')),
  drop constraint assets_check1, add constraint assets_money_check check ((category in ('cash', 'savings')) = (unit = 'money')),
  add constraint assets_savings_check check ((category = 'savings') = (form is not null and form in ('certificate', 'circle')));

create table app.certificates (
  asset_id uuid primary key,
  user_id uuid not null,
  -- Percent a year, one for each year; the last one goes on for the years after it.
  rates numeric(6, 3)[] not null check (cardinality(rates) between 1 and 10 and 0 < all (rates) and 100 >= all (rates)),
  pays text not null check (pays in ('month', 'quarter', 'half', 'year', 'end')),
  starts_on date not null check (starts_on >= '1950-01-01'),
  ends_on date not null check (ends_on > starts_on),
  foreign key (asset_id, user_id) references app.assets (id, user_id) on delete cascade
);
create index on app.certificates (user_id);

create table app.circles (
  asset_id uuid primary key,
  user_id uuid not null,
  -- Holds what is still to be paid once the person has had their turn.
  liability_id uuid not null unique,
  installment numeric(18, 2) not null check (installment > 0),
  every text not null check (every in ('week', 'half', 'month')),
  members integer not null check (members between 2 and 100),
  turn integer not null check (turn between 1 and members),
  starts_on date not null check (starts_on >= '1950-01-01'),
  -- Where things stood when it was added.
  paid_before integer not null default 0 check (paid_before between 0 and members),
  received_before boolean not null default false,
  foreign key (asset_id, user_id) references app.assets (id, user_id) on delete cascade,
  foreign key (liability_id, user_id) references app.liabilities (id, user_id) on delete cascade
);
create index on app.circles (user_id);

alter table app.certificates enable row level security;
alter table app.circles enable row level security;
create policy own on app.certificates to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
create policy own on app.circles to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
grant select, insert on app.certificates, app.circles to mahfazty_app;
grant update (rates, pays, starts_on, ends_on) on app.certificates to mahfazty_app;
grant update (turn, starts_on) on app.circles to mahfazty_app;

-- Clearing one asset. What moved between it and the person's own accounts now counts as coming from, or going, outside, so no other balance changes.
-- A circle goes together with what was still owed on it.
create or replace function app.clear_asset(target uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := app.person(); debt uuid;
begin
  if me is null then raise exception 'nobody is signed in'; end if;
  perform 1 from app.assets where id = target and user_id = me;
  if not found then return false; end if;
  select liability_id into debt from app.circles where asset_id = target and user_id = me;
  update app.transactions set type = 'deposit', asset_id = to_asset_id, to_asset_id = null where user_id = me and type = 'transfer' and asset_id = target;
  update app.transactions set type = 'withdraw', to_asset_id = null where user_id = me and type = 'transfer' and to_asset_id = target;
  update app.transactions set account_id = null where user_id = me and account_id = target and asset_id is distinct from target and (debt is null or liability_id is distinct from debt);
  update app.transactions set type = case when type in ('sell', 'dividend', 'interest', 'borrow') then 'deposit' else 'withdraw' end,
      amount = case when type = 'sell' then amount - coalesce(fee, 0) else amount + coalesce(fee, 0) end, asset_id = account_id, account_id = null, liability_id = null, quantity = null, fee = null
    where user_id = me and (asset_id = target or liability_id = debt) and account_id <> target and not (type = 'sell' and amount <= coalesce(fee, 0));
  delete from app.liabilities where id = debt and user_id = me;
  delete from app.assets where id = target and user_id = me;
  return true;
end $$;

-- The tables a backup holds, in the order they can be put back. A new table with people's records must be added here; a test fails until it is.
create function app.dump_tables() returns table (table_name text, sorted text) language sql immutable set search_path = '' as $$
  values ('profiles', 'user_id'), ('assets', 'id'), ('liabilities', 'id'), ('certificates', 'asset_id'), ('circles', 'asset_id'), ('transactions', 'seq'), ('transaction_revisions', 'transaction_id, version'),
    ('market_prices', 'id'), ('day_prices', 'on_date, symbol'), ('snapshots', 'user_id, on_date')
$$;
create or replace function app.dump() returns table (name text, columns text[], rows text)
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare t record;
begin
  for t in select * from app.dump_tables() loop
    name := t.table_name;
    select array_agg(a.attname::text order by a.attnum) into columns from pg_catalog.pg_attribute a
      where a.attrelid = format('app.%I', t.table_name)::regclass and a.attnum > 0 and not a.attisdropped;
    execute format('select coalesce(jsonb_agg(to_jsonb(r) order by %s), ''[]'')::text from app.%I r', t.sorted, t.table_name) into rows;
    return next;
  end loop;
  -- Who each id belongs to. Accounts live with Neon Auth, so after a total loss people sign up again and their records move to the new id.
  if to_regclass('neon_auth."user"') is not null then
    name := 'people'; columns := array['id', 'email'];
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''id'', u.id, ''email'', u.email) order by u.id), ''[]'')::text from neon_auth."user" u' into rows;
    return next;
  end if;
end $$;
