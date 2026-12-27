-- Photos of invoices and contracts. The picture itself stays in the database under the same row-level security as every other
-- record, and an encrypted second copy sits in private storage outside it at photos/<id>.mhfp. The six-hourly backup carries
-- only the list, because carrying the pictures every time would fill the free storage and stop the backups themselves.
create table app.photos (
  id uuid primary key,
  user_id uuid not null,
  asset_id uuid not null,
  bytes integer not null check (bytes between 1 and 1500000),
  created_at timestamptz not null default now(),
  foreign key (asset_id, user_id) references app.assets (id, user_id) on delete cascade
);
create index on app.photos (user_id, asset_id);
create table app.photo_files (
  photo_id uuid primary key references app.photos on delete cascade,
  user_id uuid not null,
  data bytea not null check (length(data) <= 1500000)
);
-- Copies whose photo is gone. They are kept as long as the backups that still list them, then deleted.
create table app.photo_trash (photo_id uuid primary key, deleted_at timestamptz not null default now());

alter table app.photos enable row level security;
alter table app.photo_files enable row level security;
alter table app.photo_trash enable row level security;
create policy own on app.photos to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
create policy own on app.photo_files to mahfazty_app using (user_id = app.person()) with check (user_id = app.person() and exists (select from app.photos p where p.id = photo_id and p.user_id = app.person()));
create policy jobs on app.photo_trash to mahfazty_jobs using (true);
grant select, insert, delete on app.photos to mahfazty_app;
grant select, insert on app.photo_files to mahfazty_app;
grant select, delete on app.photo_trash to mahfazty_jobs;

create function app.discard_photo() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into app.photo_trash (photo_id) values (old.id) on conflict do nothing; return old; end $$;
create trigger discard after delete on app.photos for each row execute function app.discard_photo();

-- Whether one more photo fits. The totals protect the free limits that the backups also live on.
create function app.photo_room() returns text language sql stable security definer set search_path = '' as $$
  select case when count(*) filter (where user_id = app.person()) >= 100 then 'mine'
    when coalesce(sum(bytes), 0) > 200000000 or count(*) filter (where created_at > now() - interval '30 days') >= 500 then 'full' else 'ok' end from app.photos
$$;
revoke all on function app.photo_room(), app.discard_photo() from public;
grant execute on function app.photo_room() to mahfazty_app;

-- A price someone is waiting for, in pounds: per gram at the chosen purity for metals, per unit for currencies.
create table app.price_alerts (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  symbol text not null check (symbol in ('gold', 'silver', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD')),
  fineness numeric(7, 3) check (fineness > 0 and fineness <= 1000),
  price numeric(16, 4) not null check (price > 0),
  rises boolean not null,
  -- Set only when the person asked for an email too.
  email text check (length(email) <= 320),
  lang text not null check (lang in ('ar', 'en')),
  created_at timestamptz not null default now(),
  reached_at timestamptz,
  reached_price numeric(16, 4),
  mailed_at timestamptz,
  check ((symbol in ('gold', 'silver')) = (fineness is not null))
);
create index on app.price_alerts (user_id);
alter table app.price_alerts enable row level security;
create policy own on app.price_alerts to mahfazty_app using (user_id = app.person()) with check (user_id = app.person());
create policy jobs_read on app.price_alerts for select to mahfazty_jobs using (true);
create policy jobs_mark on app.price_alerts for update to mahfazty_jobs using (true) with check (true);
grant select, insert, delete on app.price_alerts to mahfazty_app;
grant select, update (reached_at, reached_price, mailed_at) on app.price_alerts to mahfazty_jobs;

create or replace function app.dump_tables() returns table (table_name text, sorted text) language sql immutable set search_path = '' as $$
  values ('profiles', 'user_id'), ('assets', 'id'), ('liabilities', 'id'), ('certificates', 'asset_id'), ('circles', 'asset_id'), ('transactions', 'seq'), ('transaction_revisions', 'transaction_id, version'),
    ('market_prices', 'id'), ('day_prices', 'on_date, symbol'), ('snapshots', 'user_id, on_date'), ('zakat', 'user_id'), ('goals', 'id'), ('photos', 'id'), ('photo_trash', 'photo_id'), ('price_alerts', 'id')
$$;
