-- What the chess engine saw in each of your games, kept with your account, so another device of yours opens a
-- game's review at once and need not analyse the game again.
-- Paste this whole file into the Supabase SQL Editor and press Run. It is safe to run more than once.
--
-- One row a game, about 3 KB of text: per position the engine's score and its best line. The games themselves
-- are rows of public.user_data, as before. Without this table the site works as before and keeps this on the device.
--
--   select count(*), pg_size_pretty(sum(pg_column_size(looks))) from public.game_looks;      -- how much there is
--   select pg_size_pretty(pg_database_size(current_database()));                               -- the whole database

create table if not exists public.game_looks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game_id text not null check (char_length(game_id) between 1 and 60),
  looks text not null check (char_length(looks) <= 60000),
  primary key (user_id, game_id)
);

alter table public.game_looks enable row level security;

-- Private: only its owner can read or write it. "Delete my account" removes it through the reference above.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'game_looks' and policyname = 'Your own games') then
    create policy "Your own games" on public.game_looks
      for all to authenticated
      using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;
end $$;

grant select, insert, update, delete on public.game_looks to authenticated;
