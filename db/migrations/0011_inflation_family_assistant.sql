-- Official consumer prices, the same for everyone. `month` is the first day of the month; a whole year's average sits on its middle, 1 July.
create table app.inflation (
  source text not null check (source in ('IMF', 'World Bank')),
  month date not null,
  value numeric(14, 6) not null check (value > 0),
  fetched_at timestamptz not null default now(),
  primary key (source, month)
);
alter table app.inflation enable row level security;
create policy everyone on app.inflation for select to mahfazty_app, mahfazty_jobs using (true);
create policy jobs_add on app.inflation for insert to mahfazty_jobs with check (true);
create policy jobs_fix on app.inflation for update to mahfazty_jobs using (true) with check (true);
grant select on app.inflation to mahfazty_app;
grant select, insert, update on app.inflation to mahfazty_jobs;

-- Who agreed to the assistant, and how much they used it today. Questions are never stored.
create table app.assistant (
  user_id uuid primary key references app.profiles on delete cascade,
  agreed_text text not null,
  agreed_at timestamptz not null default now(),
  used_on date not null default current_date,
  used integer not null default 0 check (used >= 0)
);
alter table app.assistant enable row level security;
create policy own on app.assistant to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
grant select, insert, delete on app.assistant to mahfazty_app;
-- Counts one question, unless the person or everyone together has used up the day. The free allowance is shared.
create function app.count_question(mine integer, everyone integer) returns boolean language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('assistant', 0));
  if (select coalesce(sum(used), 0) from app.assistant where used_on = today) >= everyone then return false; end if;
  update app.assistant set used = case when used_on = today then used + 1 else 1 end, used_on = today where user_id = app.person() and (used_on <> today or used < mine);
  return found;
end $$;
revoke all on function app.count_question(integer, integer) from public;
grant execute on function app.count_question(integer, integer) to mahfazty_app;

-- Read-only sharing. The person invited never reaches the owner's tables: these functions hand over the chosen assets and nothing else,
-- and check on every call that the share is still there.
create table app.shares (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  owner_name text not null check (length(owner_name) between 1 and 60),
  email text not null check (email = lower(email) and length(email) <= 320),
  assets uuid[] not null check (cardinality(assets) between 1 and 200),
  agreed_text text not null,
  created_at timestamptz not null default now(),
  viewer_id uuid references app.profiles on delete cascade,
  accepted_at timestamptz,
  unique (user_id, email),
  check ((viewer_id is null) = (accepted_at is null))
);
create index on app.shares (email);
create index on app.shares (viewer_id);
-- Addresses someone invited. They may sign up during the private test, and keep their own account if the share ends.
create table app.admitted (email text primary key check (email = lower(email)), created_at timestamptz not null default now());
alter table app.shares enable row level security;
alter table app.admitted enable row level security;
create policy own on app.shares to mahfazty_app using (user_id = app.person()) with check (user_id = app.person() and viewer_id is null);
grant select, delete on app.shares to mahfazty_app;
grant insert (id, user_id, owner_name, email, assets, agreed_text) on app.shares to mahfazty_app;

create function app.admit() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into app.admitted (email) values (new.email) on conflict do nothing; return new; end $$;
create trigger admit after insert on app.shares for each row execute function app.admit();
create function app.is_admitted(address text) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select from app.admitted where email = lower(address)) $$;

-- The verified address of whoever is signed in, set by the server for one transaction like app.user_id.
create function app.address() returns text language sql stable set search_path = '' as $$ select nullif(lower(current_setting('app.email', true)), '') $$;
create function app.my_invitations() returns table (id uuid, owner_name text, accepted boolean, created_at timestamptz) language sql stable security definer set search_path = '' as $$
  select s.id, s.owner_name, s.viewer_id is not null, s.created_at from app.shares s
    where app.person() is not null and s.user_id <> app.person() and (s.viewer_id = app.person() or (s.viewer_id is null and s.email = app.address())) order by s.created_at
$$;
create function app.accept_share(share uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update app.shares set viewer_id = app.person(), accepted_at = now() where id = share and viewer_id is null and email = app.address() and user_id <> app.person();
  return found;
end $$;
create function app.leave_share(share uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from app.shares where id = share and user_id <> app.person() and (viewer_id = app.person() or (viewer_id is null and email = app.address()));
  return found;
end $$;
-- What the chosen assets hold, without notes, what was paid, or the names of anything that was not chosen.
create function app.shared_records(share uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('owner', s.owner_name,
    'assets', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'category', a.category, 'name', a.name, 'unit', a.unit, 'currency', a.currency, 'fineness', a.fineness::text, 'form', a.form, 'price_mode', a.price_mode) order by a.created_at, a.id), '[]')
      from app.assets a where a.user_id = s.user_id and a.id = any (s.assets)),
    'transactions', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'seq', x.seq, 'type', x.type, 'date', x.occurred_on, 'asset_id', case when x.asset_id = any (s.assets) then x.asset_id end,
        'to_asset_id', case when x.to_asset_id = any (s.assets) then x.to_asset_id end, 'account_id', case when x.account_id = any (s.assets) then x.account_id end,
        'quantity', x.quantity::text, 'amount', case when x.type not in ('buy', 'sell') or coalesce(x.account_id = any (s.assets), false) then x.amount::text end, 'currency', x.currency, 'rate', x.rate::text, 'price', x.price::text, 'fee', x.fee::text) order by x.seq), '[]')
      from app.transactions x where x.user_id = s.user_id and x.deleted_at is null and (x.asset_id = any (s.assets) or x.to_asset_id = any (s.assets) or x.account_id = any (s.assets))))
  from app.shares s where s.id = share and s.viewer_id = app.person()
$$;
revoke all on function app.admit(), app.is_admitted(text), app.my_invitations(), app.accept_share(uuid), app.leave_share(uuid), app.shared_records(uuid) from public;
grant execute on function app.is_admitted(text), app.address(), app.my_invitations(), app.accept_share(uuid), app.leave_share(uuid), app.shared_records(uuid) to mahfazty_app;

create or replace function app.dump_tables() returns table (table_name text, sorted text) language sql immutable set search_path = '' as $$
  values ('profiles', 'user_id'), ('assets', 'id'), ('liabilities', 'id'), ('certificates', 'asset_id'), ('circles', 'asset_id'), ('transactions', 'seq'), ('transaction_revisions', 'transaction_id, version'),
    ('market_prices', 'id'), ('day_prices', 'on_date, symbol'), ('snapshots', 'user_id, on_date'), ('zakat', 'user_id'), ('goals', 'id'), ('photos', 'id'), ('photo_trash', 'photo_id'), ('price_alerts', 'id'),
    ('inflation', 'source, month'), ('assistant', 'user_id'), ('admitted', 'email'), ('shares', 'id')
$$;
