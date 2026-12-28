-- The home page each person arranged. Null is the arrangement everyone starts with.
alter table app.profiles add column home jsonb check (home is null or (jsonb_typeof(home) = 'object' and length(home::text) < 2000));
grant update (home) on app.profiles to mahfazty_app;

-- Two-step login. The sign-in service has no second step yet, so the app keeps its own and lets a session in only after the code.
create table app.second_factors (
  user_id uuid primary key references app.profiles on delete cascade,
  -- Encrypted by the server before it gets here.
  secret text not null check (length(secret) < 400),
  -- Null while the person is still setting it up, which changes nothing about signing in.
  enabled_at timestamptz,
  -- The last code accepted, so the same code never works twice.
  last_step bigint not null default 0,
  fails integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
-- Codes for the day the phone is lost. Only their hashes are kept, and each works once.
create table app.recovery_codes (
  user_id uuid not null references app.second_factors on delete cascade,
  hash text not null check (length(hash) = 64),
  used_at timestamptz,
  primary key (user_id, hash)
);
-- What a person needs to recognise each signed-in device. No address is kept.
create table app.sessions (
  user_id uuid not null references app.profiles on delete cascade,
  session_id text not null check (length(session_id) between 1 and 100),
  device text not null default '' check (length(device) <= 60),
  country text check (country ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  -- When this session gave its second code, and when it was signed out from another device.
  passed_at timestamptz,
  ended_at timestamptz,
  primary key (user_id, session_id)
);

create table app.feedback (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  kind text not null check (kind in ('problem', 'number', 'idea')),
  message text not null check (length(btrim(message)) between 3 and 2000),
  -- The page's address without anything after it, and the browser. Never what the page showed.
  page text not null check (length(page) <= 200),
  device text not null default '' check (length(device) <= 60),
  -- Only when the person asked for an answer.
  email text check (length(email) <= 200),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index on app.feedback (user_id, created_at desc);

do $$ declare t text; begin
  foreach t in array array['second_factors', 'recovery_codes', 'sessions', 'feedback'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('create policy own on app.%I to mahfazty_app using (user_id = app.person()) with check (user_id = app.person())', t);
  end loop;
end $$;
grant select, insert, delete on app.second_factors, app.recovery_codes, app.sessions to mahfazty_app;
grant update (secret, enabled_at, last_step, fails, locked_until, created_at) on app.second_factors to mahfazty_app;
grant update (used_at) on app.recovery_codes to mahfazty_app;
grant update (device, country, seen_at, passed_at, ended_at) on app.sessions to mahfazty_app;
grant select, insert on app.feedback to mahfazty_app;
-- The person who runs Mahfazty reads reports through the jobs role.
create policy jobs on app.feedback to mahfazty_jobs using (true) with check (true);
grant select, update (done_at) on app.feedback to mahfazty_jobs;

create or replace function app.dump_tables() returns table (table_name text, sorted text) language sql immutable set search_path = '' as $$
  values ('profiles', 'user_id'), ('assets', 'id'), ('liabilities', 'id'), ('certificates', 'asset_id'), ('circles', 'asset_id'), ('transactions', 'seq'), ('transaction_revisions', 'transaction_id, version'),
    ('market_prices', 'id'), ('day_prices', 'on_date, symbol'), ('snapshots', 'user_id, on_date'), ('zakat', 'user_id'), ('goals', 'id'), ('photos', 'id'), ('photo_trash', 'photo_id'), ('price_alerts', 'id'),
    ('inflation', 'source, month'), ('assistant', 'user_id'), ('admitted', 'email'), ('shares', 'id'), ('chats', 'id'), ('chat_messages', 'id'), ('memories', 'id'), ('debt_plans', 'liability_id'), ('leases', 'asset_id'), ('reminders', 'id'), ('imports', 'id'), ('legacy', 'user_id'),
    ('second_factors', 'user_id'), ('recovery_codes', 'user_id, hash'), ('sessions', 'user_id, session_id'), ('feedback', 'id')
$$;
