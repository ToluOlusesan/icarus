-- Flag-for-review shared store. Run once in the Supabase SQL editor
-- (Dashboard → SQL Editor → New query → paste → Run).
create table if not exists public.flags (
  id text primary key,          -- icon id, e.g. "Wallet" or "Search B"
  flagged_by text,
  note text,
  flagged_at date default current_date
);

alter table public.flags enable row level security;

-- The app uses the public anon key, so let it read and write flags.
create policy "flags read" on public.flags for select using (true);
create policy "flags insert" on public.flags for insert with check (true);
create policy "flags update" on public.flags for update using (true);
create policy "flags delete" on public.flags for delete using (true);
