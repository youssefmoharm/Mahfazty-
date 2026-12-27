-- Conversations with the assistant and what it remembers about each person. Only their owner can read them: sharing never reaches these tables.
create table app.chats (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  title text not null check (length(title) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index on app.chats (user_id, updated_at desc);
create table app.chat_messages (
  id bigint generated always as identity primary key,
  chat_id uuid not null,
  user_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) <= 6000),
  -- The figures the answer rests on, as they were that day.
  cards jsonb not null default '[]' check (jsonb_typeof(cards) = 'array' and length(cards::text) < 40000),
  created_at timestamptz not null default now(),
  foreign key (chat_id, user_id) references app.chats (id, user_id) on delete cascade
);
create index on app.chat_messages (chat_id, id);
create index on app.chat_messages (user_id, id desc);
create table app.memories (
  id uuid primary key,
  user_id uuid not null references app.profiles on delete cascade,
  note text not null check (length(note) between 1 and 300),
  created_at timestamptz not null default now()
);
create index on app.memories (user_id);
do $$ declare t text; begin
  foreach t in array array['chats', 'chat_messages', 'memories'] loop
    execute format('alter table app.%I enable row level security', t);
    execute format('create policy own on app.%I to mahfazty_app using (user_id = app.person()) with check (user_id = app.person())', t);
  end loop;
end $$;
grant select, insert, delete on app.chats, app.chat_messages, app.memories to mahfazty_app;
grant update (title, updated_at) on app.chats to mahfazty_app;
grant update (note) on app.memories to mahfazty_app;
-- Off means nothing new is remembered and nothing remembered is used.
alter table app.assistant add column memory boolean not null default true;
-- Agreement is changed and not deleted, so stopping and starting again never resets the day's count.
grant update (memory, agreed_text, agreed_at) on app.assistant to mahfazty_app;
revoke delete on app.assistant from mahfazty_app;

create or replace function app.dump_tables() returns table (table_name text, sorted text) language sql immutable set search_path = '' as $$
  values ('profiles', 'user_id'), ('assets', 'id'), ('liabilities', 'id'), ('certificates', 'asset_id'), ('circles', 'asset_id'), ('transactions', 'seq'), ('transaction_revisions', 'transaction_id, version'),
    ('market_prices', 'id'), ('day_prices', 'on_date, symbol'), ('snapshots', 'user_id, on_date'), ('zakat', 'user_id'), ('goals', 'id'), ('photos', 'id'), ('photo_trash', 'photo_id'), ('price_alerts', 'id'),
    ('inflation', 'source, month'), ('assistant', 'user_id'), ('admitted', 'email'), ('shares', 'id'), ('chats', 'id'), ('chat_messages', 'id'), ('memories', 'id')
$$;
