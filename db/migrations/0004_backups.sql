-- Everything needed to rebuild the database, for the encrypted backups.
--
-- Rows travel as text the database wrote itself, so no number or time is changed on the way out and back in.
-- A new table with people's records must be added to the list in app.dump(); a test fails until it is.

create table app.backups (
  id bigint generated always as identity primary key,
  path text not null unique,
  bytes integer not null,
  taken_at timestamptz not null default now(),
  -- When this file was last read back, restored into an empty database and found identical.
  restored_at timestamptz
);
create index on app.backups (taken_at desc);
alter table app.backups enable row level security;
create policy everyone on app.backups for select to mahfazty_app using (true);
create policy jobs on app.backups to mahfazty_jobs using (true) with check (true);
grant select (taken_at, restored_at) on app.backups to mahfazty_app;
grant select, insert, update (restored_at) on app.backups to mahfazty_jobs;

-- Stable, so every table is read as of the same moment.
create function app.dump() returns table (name text, columns text[], rows text)
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare t record;
begin
  for t in select * from (values
    ('profiles', 'user_id'), ('assets', 'id'), ('liabilities', 'id'), ('transactions', 'seq'), ('transaction_revisions', 'transaction_id, version'),
    ('market_prices', 'id'), ('day_prices', 'on_date, symbol'), ('snapshots', 'user_id, on_date')) as x (table_name, sorted)
  loop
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
revoke all on function app.dump() from public;
grant execute on function app.dump() to mahfazty_jobs;
