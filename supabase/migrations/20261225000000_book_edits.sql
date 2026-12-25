-- Edit mode for the books (bookedits.js, bookeditor.js): what was changed in a book on the page itself.
-- Paste this whole file into the Supabase SQL Editor and press Run. It is safe to run more than once.
--
-- Who may change the books stands in book_editors. Nobody can add himself: it is filled here, in the
-- SQL Editor, with
--   insert into public.book_editors select id from auth.users where lower(email) = lower('you@example.com')
--   on conflict do nothing;

create table if not exists public.book_editors (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.book_editors enable row level security;
revoke all on public.book_editors from public, anon, authenticated;

-- One row per changed piece of text: its new words, and what the board does at which word.
create table if not exists public.book_edits (
  book text not null check (book ~ '^book-[a-z0-9-]{1,60}$'),
  key text not null check (char_length(key) between 1 and 120),
  value jsonb not null check (jsonb_typeof(value) = 'object' and char_length(value::text) <= 60000),
  updated_at timestamptz not null default now(),
  primary key (book, key)
);
alter table public.book_edits enable row level security;
revoke all on public.book_edits from public, anon, authenticated;
grant select on public.book_edits to anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'book_edits' and policyname = 'Everyone reads the books') then
    create policy "Everyone reads the books" on public.book_edits for select using (true);
  end if;
end $$;

-- May the signed-in person change the books? The page shows its Edit button only then.
create or replace function public.book_editor() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.book_editors where user_id = (select auth.uid())); $$;
revoke all on function public.book_editor() from public, anon;
grant execute on function public.book_editor() to authenticated;

-- The only way to change a book: a set of changes { key: value }, all or nothing.
create or replace function public.publish_book_edits(p_book text, p_edits jsonb) returns integer
  language plpgsql security definer set search_path = ''
as $$
declare
  n integer;
begin
  if not public.book_editor() then
    raise exception 'This account may not change the books' using errcode = '42501';
  end if;
  insert into public.book_edits as e (book, key, value, updated_at)
    select p_book, x.key, x.value, now() from jsonb_each(p_edits) x
    on conflict (book, key) do update set value = excluded.value, updated_at = excluded.updated_at;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.publish_book_edits(text, jsonb) from public, anon;
grant execute on function public.publish_book_edits(text, jsonb) to authenticated;
