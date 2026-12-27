-- Past days whose prices could not be fetched, so the hourly job does not ask for them forever.
create table app.day_gaps (
  on_date date primary key,
  tries integer not null default 1,
  tried_at timestamptz not null default now()
);
alter table app.day_gaps enable row level security;
create policy jobs on app.day_gaps to mahfazty_jobs using (true) with check (true);
grant select, insert, update on app.day_gaps to mahfazty_jobs;
