-- Usernames nobody can take on the site: everything that sounds official, and the names of famous players.
-- Paste this whole file into the Supabase SQL Editor and press Run. It is safe to run more than once.
--
--   select public.name_reserved('adm1n');                           -- may the site give this name away? true = no
--   select public.give_name('you@example.com', 'support');          -- give a reserved name to an account of yours
--   insert into public.reserved_names values ('newword', 'exact');  -- reserve one more
--   select username from public.profiles where public.name_reserved(username);   -- who has one already
--
-- Accounts that have such a name keep it. The rule is a trigger on profiles, so it holds whatever a browser sends.

-- how: exact     the whole name, with or without digits around it (support, support2)
--      only      the whole name, but digits around it make it a free name again (sebastian, not sebastian92)
--      part      also as one part of a name (john_support)
--      edge      also at the start or the end of a name (siteadmin; not badminton)
--      anywhere  wherever it stands (thee4c5official)
create table if not exists public.reserved_names (
  name text primary key check (name = lower(name)),
  how text not null default 'exact' check (how in ('exact', 'only', 'part', 'edge', 'anywhere'))
);
alter table public.reserved_names enable row level security;
revoke all on public.reserved_names from public, anon, authenticated;

insert into public.reserved_names (name, how)
  select n, 'anywhere' from unnest(string_to_array('e4c5 official administrator moderator walonker', ' ')) n
  union all
  select n, 'edge' from unnest(string_to_array('admin', ' ')) n
  union all
  select n, 'part' from unnest(string_to_array(
    'support staff founder cofounder ceo mod sysadmin superuser helpdesk webmaster hostmaster postmaster security billing chesscoach', ' ')) n
  union all
  select n, 'only' from unnest(string_to_array('sebastian', ' ')) n
  union all
  select n, 'exact' from regexp_split_to_table(
    'root system owner team verified developer developers dev host site website manager management employee
     help contact info service services customerservice abuse privacy legal terms payment payments sales press media news noreply donotreply mail email newsletter
     coach thecoach aicoach thechesscoach
     fide arbiter chesscom chessdotcom lichess lichessorg chessbase chessable chess24 stockfish leela leelachesszero
     null undefined none nobody anonymous guest user username test tester bot api www login logout signin signup register settings options profile account accounts everyone everybody all deleted unknown
     premium free pro moderation
     magnuscarlsen carlsen drdrunkenstein hikaru hikarunakamura nakamura gmhikaru fabianocaruana caruana gukesh gukeshd gukeshdommaraju dingliren
     vishyanand viswanathananand garrykasparov kasparov anatolykarpov karpov vladimirkramnik kramnik veselintopalov topalov
     alirezafirouzja firouzja praggnanandhaa arjunerigaisi erigaisi nodirbekabdusattorov abdusattorov javokhirsindarov sindarov
     iannepomniachtchi nepomniachtchi anishgiri wesleyso levonaronian maximevachierlagrave vachierlagrave vincentkeymer hansniemann viditgujrathi
     weiyi houyifan juwenjun judithpolgar juditpolgar levyrozman gothamchess agadmator danielnaroditsky', '\s+') n
  on conflict (name) do nothing;
-- How a name looks: no capitals, no _ and -, and the digits and letters that pass for one another made the same.
create or replace function public.name_looks(name text) returns text
  language sql immutable set search_path = ''
  as $$ select translate(regexp_replace(lower(name), '[^a-z0-9]', '', 'g'), '013457i', 'oleastl') $$;

create or replace function public.name_reserved(name text) returns boolean
  language sql stable security definer set search_path = ''
as $$
  with given as (
    select public.name_looks($1) as whole,
      -- without digits around it: admin2, 1admin
      public.name_looks(regexp_replace(regexp_replace(lower($1), '[^a-z0-9]', '', 'g'), '^[0-9]+|[0-9]+$', '', 'g')) as bare,
      array(select public.name_looks(p) from regexp_split_to_table(lower($1), '[^a-z0-9]+') p
        union all select public.name_looks(regexp_replace(p, '^[0-9]+|[0-9]+$', '', 'g')) from regexp_split_to_table(lower($1), '[^a-z0-9]+') p) as parts
  ), listed as (select public.name_looks(r.name) as word, r.how from public.reserved_names r)
  select exists (select 1 from given g, listed l where g.whole = l.word
    or (l.how <> 'only' and g.bare = l.word)
    or (l.how in ('part', 'edge', 'anywhere') and l.word = any (g.parts))
    or (l.how = 'edge' and (starts_with(g.bare, l.word) or right(g.bare, length(l.word)) = l.word))
    or (l.how = 'anywhere' and strpos(g.whole, l.word) > 0));
$$;
revoke all on function public.name_reserved(text) from public;
grant execute on function public.name_reserved(text) to anon, authenticated;

-- Not a security definer: current_user tells the site (authenticated) from the SQL Editor.
create or replace function public.keep_reserved_names() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  if current_user::text in ('anon', 'authenticated')
     and (tg_op = 'INSERT' or lower(new.username) is distinct from lower(old.username))
     and public.name_reserved(new.username) then
    raise exception 'The username % is reserved', new.username using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists keep_reserved_names on public.profiles;
create trigger keep_reserved_names before insert or update of username on public.profiles
  for each row execute function public.keep_reserved_names();

-- Only for the SQL Editor: an account of yours gets the name, also a reserved one.
create or replace function public.give_name(email text, name text) returns text
  language plpgsql set search_path = ''
as $$
declare
  account uuid;
begin
  select u.id into account from auth.users u where lower(u.email) = lower($1);
  if account is null then raise exception 'There is no account with the email %. Create it on the site first.', $1; end if;
  insert into public.profiles (id, username) values (account, $2)
    on conflict (id) do update set username = excluded.username;
  return $1 || ' is ' || $2 || ' now';
end $$;
revoke all on function public.give_name(text, text) from public, anon, authenticated;
