-- e4c5.org accounts. Paste this whole file into the Supabase SQL Editor and press Run.
-- It is safe to run more than once.

-- Each account's public username.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_-]{3,20}$'),
  username_lower text generated always as (lower(username)) stored unique,
  created_at timestamptz not null default now()
);

-- Everything the app saves for an account: one row per game, one for the
-- statistics, one per setting or progress list. `t` is the time of the last
-- change in milliseconds, set by the app.
create table if not exists public.user_data (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (char_length(key) between 1 and 200),
  value jsonb,
  t bigint not null default 0,
  primary key (user_id, key)
);

alter table public.profiles enable row level security;
alter table public.user_data enable row level security;

-- Usernames can be read by everyone; only the owner can set or change theirs.
-- Saved data is private: only its owner can read or write it.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'Usernames are public') then
    create policy "Usernames are public" on public.profiles
      for select using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'Create your own profile') then
    create policy "Create your own profile" on public.profiles
      for insert to authenticated with check ((select auth.uid()) = id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'Change your own profile') then
    create policy "Change your own profile" on public.profiles
      for update to authenticated
      using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_data' and policyname = 'Your own data') then
    create policy "Your own data" on public.user_data
      for all to authenticated
      using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;
end $$;

grant usage on schema public to anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert (id, username), update (username) on public.profiles to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;

-- "Delete my account" in the app: removes the login and, through the
-- references above, the username and all saved data.
create or replace function public.delete_my_account() returns void
  language sql security definer set search_path = ''
  as $$ delete from auth.users where id = (select auth.uid()); $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- The AI coach (supabase/functions/coach). How many questions each account
-- has asked per day, so the coach function can keep a daily limit. Nobody can
-- read or change this table directly: the function below is the only door.
create table if not exists public.coach_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  n integer not null default 0,
  primary key (user_id, day)
);
alter table public.coach_usage enable row level security;
revoke all on public.coach_usage from anon, authenticated;

-- Called by the coach function with the asking person's own login. Counts one
-- question (or, with spend = false, only looks) and says who is asking.
create or replace function public.coach_use(spend boolean default true) returns json
  language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date := (now() at time zone 'utc')::date;
  used integer;
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if spend then
    insert into public.coach_usage as u (user_id, day, n) values (uid, today, 1)
      on conflict (user_id, day) do update set n = u.n + 1
      returning u.n into used;
  else
    select n into used from public.coach_usage where user_id = uid and day = today;
  end if;
  return json_build_object(
    'id', uid,
    'count', coalesce(used, 0),
    'email', (select email from auth.users where id = uid),
    'username', (select username from public.profiles where id = uid));
end $$;
revoke all on function public.coach_use(boolean) from public, anon;
grant execute on function public.coach_use(boolean) to authenticated;
