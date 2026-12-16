-- Habit Tracker: database tables for cross-device sync.
-- Run this once in your Supabase project (SQL Editor -> New query -> paste -> Run).
-- It is safe to run again: it only creates what is missing and refreshes the rules.

-- Habits ---------------------------------------------------------------------
create table if not exists public.habits (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null,
  name       text        not null check (char_length(name) between 1 and 40),
  emoji      text        check (char_length(emoji) <= 16),
  color      text        check (char_length(color) <= 20),
  position   integer,                              -- display order
  created_on date        not null,
  deleted    boolean     not null default false,   -- deleted habits are kept so other devices learn about it
  updated_at timestamptz not null,                 -- when the change was made (device clock)
  synced_at  timestamptz not null default now(),   -- when the server received it (set by trigger)
  primary key (user_id, id)
);

-- Upgrading a database made for app v1: add the v2 columns (nullable; the app fills in defaults).
alter table public.habits add column if not exists emoji text check (char_length(emoji) <= 16);
alter table public.habits add column if not exists color text check (char_length(color) <= 20);
alter table public.habits add column if not exists position integer;

-- Daily check-offs -----------------------------------------------------------
create table if not exists public.habit_logs (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id   text        not null,
  day        date        not null,
  done       boolean     not null,                 -- un-checking sets this to false
  updated_at timestamptz not null,
  synced_at  timestamptz not null default now(),
  primary key (user_id, habit_id, day),
  foreign key (user_id, habit_id) references public.habits (user_id, id) on delete cascade
);

-- Devices ask "what changed since I last looked?", so index by sync time.
create index if not exists habits_user_synced_idx on public.habits (user_id, synced_at);
create index if not exists habit_logs_user_synced_idx on public.habit_logs (user_id, synced_at);

-- Last write wins ------------------------------------------------------------
-- If an older edit arrives late (a phone that was offline), it must not
-- overwrite a newer one. Every accepted write also gets a fresh synced_at.
create or replace function public.sync_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;  -- keep the newer row that is already stored
  end if;
  new.synced_at := now();
  return new;
end;
$$;

revoke execute on function public.sync_guard() from public, anon, authenticated;

drop trigger if exists habits_sync_guard on public.habits;
create trigger habits_sync_guard
  before insert or update on public.habits
  for each row execute function public.sync_guard();

drop trigger if exists habit_logs_sync_guard on public.habit_logs;
create trigger habit_logs_sync_guard
  before insert or update on public.habit_logs
  for each row execute function public.sync_guard();

-- Who can reach the tables ---------------------------------------------------
-- Only signed-in users, and (below) only their own rows. Start from nothing, then allow
-- read / add / change. Nothing is ever hard-deleted, so delete and truncate stay off.
revoke all on public.habits, public.habit_logs from anon, authenticated;
grant select, insert, update on public.habits, public.habit_logs to authenticated;

-- Row Level Security: each user sees and changes only their own rows ----------
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;

drop policy if exists "Users manage their own habits" on public.habits;
create policy "Users manage their own habits" on public.habits
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own habit logs" on public.habit_logs;
create policy "Users manage their own habit logs" on public.habit_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Tidy-up for a helper Supabase adds to new projects ----------------------------
-- rls_auto_enable() turns on RLS for every new table from an event trigger. It never
-- needs to be called through the API, so remove that permission (silences a security warning).
do $$
begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
