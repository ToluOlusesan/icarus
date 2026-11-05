-- The Studio database. Run once in the Supabase SQL editor
-- (Dashboard → SQL Editor → New query → paste → Run).
--
-- One row holds the whole Studio database as JSON (shelf entries, file
-- records, 3D-library changes, history, flags, passwords). `version` goes up
-- on every save; the API only saves over the version it read, so concurrent
-- edits never overwrite each other.
create table if not exists public.icarus_state (
  id int primary key check (id = 1),
  doc jsonb not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);

-- Row-level security on with no policies: only the service key (used by the
-- Edge Function and npm run push:studio) can read or write it. The anon key
-- in the site can't, which keeps the passwords private.
alter table public.icarus_state enable row level security;
