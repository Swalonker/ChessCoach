-- e4c5.org games warehouse. Paste this whole file into the Supabase SQL Editor
-- and press Run, after 20261210000000_accounts.sql. It is safe to run more than once.
--
-- The app saves everything as JSON rows in public.user_data (see 20261210000000_accounts.sql).
-- This file turns those rows into proper tables, kept up to date by a trigger:
--
--   warehouse.openings           one row per opening name (shared, like a dimension table)
--   warehouse.games              one row per analysed game
--   warehouse.moves              one row per half-move, parsed from the PGN, with the clock
--   warehouse.mistakes           one row per mistake the engine found in your moves
--   warehouse.training_attempts  one row per puzzle, course line, drill or Warm up try
--
-- The Stats page reads them through the public.stats_* functions at the end,
-- which only ever return the signed-in person's own rows.

create schema if not exists warehouse;
revoke all on schema warehouse from public, anon, authenticated;

-- ------------------------------------------------------------------ tables
create table if not exists warehouse.openings (
  opening_id serial primary key,
  name text not null unique,             -- "Sicilian Defense: Najdorf Variation"
  family text not null,                  -- "Sicilian Defense"
  eco text not null default ''           -- "B90"
);

create table if not exists warehouse.games (
  user_id uuid not null references auth.users (id) on delete cascade,
  game_id text not null,
  played_at timestamptz,                 -- UTC; local time is worked out per query
  site text not null default '',         -- lichess | chess.com | e4c5 | other
  speed text not null default '',        -- bullet | blitz | rapid | classical | daily
  time_control text not null default '',
  colour char(1) not null check (colour in ('w', 'b')),
  result text not null check (result in ('Win', 'Draw', 'Loss')),
  score numeric(2, 1) not null,          -- 1, 0.5 or 0
  opponent text not null default '',
  my_rating integer,
  opp_rating integer,
  opening_id integer references warehouse.openings (opening_id),
  half_moves integer not null default 0,
  avg_loss numeric,                      -- winning chances lost per move, lower is better
  pgn_md5 text not null default '',
  primary key (user_id, game_id)
);
create index if not exists games_user_time on warehouse.games (user_id, played_at);

create table if not exists warehouse.moves (
  user_id uuid not null,
  game_id text not null,
  ply integer not null,                  -- 1 = White's first move
  move_no integer not null,
  side char(1) not null,
  san text not null,
  mine boolean not null,
  clock_s numeric,                       -- clock left after the move, in seconds
  primary key (user_id, game_id, ply),
  foreign key (user_id, game_id) references warehouse.games on delete cascade
);

create table if not exists warehouse.mistakes (
  user_id uuid not null,
  game_id text not null,
  mistake_id text not null,
  move_no integer,
  phase text,                            -- opening | middlegame | endgame
  severity text,                         -- Mistake | Blunder
  tag text,
  played text,
  best text,
  wp_before numeric,
  drop numeric,                          -- winning chances lost, in percent
  clock_s numeric,
  box integer,                           -- review box of the puzzle made from it
  due date,
  fav boolean not null default false,
  primary key (user_id, game_id, mistake_id),
  foreign key (user_id, game_id) references warehouse.games on delete cascade
);

create table if not exists warehouse.training_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  attempt_id text not null,
  at timestamptz not null,
  kind text not null,                    -- puzzle | course | drill | routine | endgame | quiz | book
  ref text not null default '',          -- which puzzle, course or line
  ok boolean not null,
  tries integer,
  ms integer,                            -- how long it took
  primary key (user_id, attempt_id)
);
create index if not exists attempts_user_time on warehouse.training_attempts (user_id, at);

revoke all on all tables in schema warehouse from public, anon, authenticated;
alter table warehouse.games enable row level security;
alter table warehouse.moves enable row level security;
alter table warehouse.mistakes enable row level security;
alter table warehouse.training_attempts enable row level security;

-- ------------------------------------------------------------------ loading
-- PGN tag pairs as one JSON object: {"White": "...", "WhiteElo": "1712", ...}
create or replace function warehouse.pgn_headers(pgn text) returns jsonb
  language sql immutable set search_path = ''
as $$
  select coalesce(jsonb_object_agg(m[1], m[2]), '{}'::jsonb)
  from regexp_matches(coalesce(pgn, ''), '\[(\w+)\s+"([^"]*)"\]', 'g') as m;
$$;

-- The moves of a PGN, one row per half-move, with the clock comment if there is one.
create or replace function warehouse.pgn_moves(pgn text)
  returns table (ply integer, san text, clock_s numeric)
  language plpgsql immutable set search_path = ''
as $$
declare
  body text := regexp_replace(coalesce(pgn, ''), '\[\w+\s+"[^"]*"\]', '', 'g');
  i integer;
begin
  -- Side lines in brackets, innermost first.
  for i in 1..4 loop
    body := regexp_replace(body, '\([^()]*\)', ' ', 'g');
  end loop;
  return query
    select n::integer,
           regexp_replace(m[1], '[!?]+$', ''),
           (select c[1]::numeric * 3600 + c[2]::numeric * 60 + c[3]::numeric
              from regexp_matches(coalesce(m[2], ''), '%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)') as c)
    from regexp_matches(body,
           '\m((?:[NBRQK][a-h]?[1-8]?x?[a-h][1-8]|[a-h](?:x[a-h])?[1-8](?:=[NBRQ])?|O-O-O|O-O)[+#]?[!?]*)\s*(\{[^}]*\})?',
           'g') with ordinality as t (m, n);
end $$;

create or replace function warehouse.speed_of(tc text) returns text
  language sql immutable set search_path = ''
as $$
  select case
    when tc is null or tc = '' or tc = '-' then ''
    when tc like '%/%' then 'daily'
    when tc ~ '^\d+(\+\d+)?$' then
      case
        when split_part(tc, '+', 1)::int + 40 * coalesce(nullif(split_part(tc, '+', 2), '')::int, 0) < 180 then 'bullet'
        when split_part(tc, '+', 1)::int + 40 * coalesce(nullif(split_part(tc, '+', 2), '')::int, 0) < 480 then 'blitz'
        when split_part(tc, '+', 1)::int + 40 * coalesce(nullif(split_part(tc, '+', 2), '')::int, 0) < 1500 then 'rapid'
        else 'classical' end
    else '' end;
$$;

drop function if exists warehouse.opening_id(text, text);
create or replace function warehouse.opening_id(op_name text, op_eco text) returns integer
  language plpgsql set search_path = ''
as $$
declare
  clean text := nullif(trim(coalesce(op_name, '')), '');
  found integer;
begin
  if clean is null then clean := coalesce(nullif(trim(op_eco), ''), 'Unknown'); end if;
  select o.opening_id into found from warehouse.openings o where o.name = clean;
  if found is null then
    insert into warehouse.openings (name, family, eco)
      values (clean, trim(split_part(split_part(clean, ':', 1), ',', 1)), coalesce(op_eco, ''))
      on conflict (name) do update set eco = coalesce(nullif(warehouse.openings.eco, ''), excluded.eco)
      returning opening_id into found;
  end if;
  return found;
end $$;

-- One saved game record (the JSON the app keeps) into games, moves and mistakes.
create or replace function warehouse.load_game(uid uuid, g jsonb) returns void
  language plpgsql set search_path = ''
as $$
declare
  h jsonb := warehouse.pgn_headers(g->>'pgn');
  me char(1) := case when g->>'colour' = 'Black' then 'b' else 'w' end;
  md5sum text := md5(coalesce(g->>'pgn', ''));
  old_md5 text;
  site_raw text := lower(coalesce(h->>'Site', ''));
  stamp text := coalesce(nullif(h->>'UTCDate', ''), h->>'Date', '') || ' ' || coalesce(nullif(h->>'UTCTime', ''), '00:00:00');
  played timestamptz;
begin
  if g->>'id' is null or g->>'result' not in ('Win', 'Draw', 'Loss') then return; end if;
  if stamp ~ '^\d{4}\.\d{2}\.\d{2} \d{2}:\d{2}:\d{2}$' then
    begin
      played := (to_timestamp(stamp, 'YYYY.MM.DD HH24:MI:SS')::timestamp) at time zone 'UTC';
    exception when others then
      played := null;
    end;
  end if;
  select pgn_md5 into old_md5 from warehouse.games where user_id = uid and game_id = g->>'id';

  insert into warehouse.games as x (user_id, game_id, played_at, site, speed, time_control, colour, result, score,
      opponent, my_rating, opp_rating, opening_id, half_moves, avg_loss, pgn_md5)
  values (uid, g->>'id', played,
      case when site_raw like '%lichess%' then 'lichess' when site_raw like '%chess.com%' then 'chess.com'
           when site_raw like '%e4c5%' then 'e4c5' else 'other' end,
      warehouse.speed_of(coalesce(nullif(g->>'time_control', ''), h->>'TimeControl')),
      coalesce(g->>'time_control', ''), me, g->>'result',
      case g->>'result' when 'Win' then 1 when 'Draw' then 0.5 else 0 end,
      coalesce(g->>'opponent', ''),
      nullif(substring(h->>(case me when 'w' then 'WhiteElo' else 'BlackElo' end) from '^\d+'), '')::int,
      nullif(substring(h->>(case me when 'w' then 'BlackElo' else 'WhiteElo' end) from '^\d+'), '')::int,
      warehouse.opening_id(coalesce(nullif(h->>'Opening', ''), g->>'opening'), h->>'ECO'),
      0, nullif(g->>'avg_loss', '')::numeric, md5sum)
  on conflict (user_id, game_id) do update set
      played_at = excluded.played_at, site = excluded.site, speed = excluded.speed,
      time_control = excluded.time_control, colour = excluded.colour, result = excluded.result,
      score = excluded.score, opponent = excluded.opponent, my_rating = excluded.my_rating,
      opp_rating = excluded.opp_rating, opening_id = excluded.opening_id,
      avg_loss = excluded.avg_loss, pgn_md5 = excluded.pgn_md5;

  -- The moves only change when the PGN does (practising a puzzle saves the game again).
  if old_md5 is distinct from md5sum then
    delete from warehouse.moves where user_id = uid and game_id = g->>'id';
    insert into warehouse.moves (user_id, game_id, ply, move_no, side, san, mine, clock_s)
      select uid, g->>'id', p.ply, (p.ply + 1) / 2, case when p.ply % 2 = 1 then 'w' else 'b' end,
             p.san, (p.ply % 2 = 1) = (me = 'w'), p.clock_s
      from warehouse.pgn_moves(g->>'pgn') p;
    update warehouse.games set half_moves = (select count(*) from warehouse.moves m
      where m.user_id = uid and m.game_id = g->>'id') where user_id = uid and game_id = g->>'id';
  end if;

  delete from warehouse.mistakes where user_id = uid and game_id = g->>'id';
  insert into warehouse.mistakes (user_id, game_id, mistake_id, move_no, phase, severity, tag, played, best,
      wp_before, drop, clock_s, box, due, fav)
    select uid, g->>'id', m->>'id', nullif(m->>'move_no', '')::int, m->>'phase', m->>'severity', m->>'tag',
           m->>'played', m->>'best', nullif(m->>'wp_before', '')::numeric, nullif(m->>'drop', '')::numeric,
           case when jsonb_typeof(m->'clock') = 'number' then (m->>'clock')::numeric end,
           nullif(m->>'box', '')::int,
           case when m->>'due' ~ '^\d{4}-\d{2}-\d{2}$' then (m->>'due')::date end,
           coalesce((m->>'fav')::boolean, false)
    from jsonb_array_elements(case when jsonb_typeof(g->'mistakes') = 'array' then g->'mistakes' else '[]' end) m
    where m->>'id' is not null
    on conflict do nothing;
end $$;

-- One month of the training log (localStorage chess-coach.log-YYYY-MM): a list of
-- {id, t, k, r, ok, n, ms}. Attempts are only ever added.
create or replace function warehouse.load_attempts(uid uuid, list jsonb) returns void
  language sql set search_path = ''
as $$
  insert into warehouse.training_attempts (user_id, attempt_id, at, kind, ref, ok, tries, ms)
    select uid, a->>'id', to_timestamp((a->>'t')::bigint / 1000.0), coalesce(a->>'k', 'other'),
           coalesce(a->>'r', ''), coalesce((a->>'ok')::boolean, false),
           nullif(a->>'n', '')::int, nullif(a->>'ms', '')::int
    from jsonb_array_elements(case when jsonb_typeof(list) = 'array' then list else '[]' end) a
    where a->>'id' is not null and a->>'t' ~ '^\d+$'
  on conflict do nothing;
$$;

-- The trigger: every saved row that is a game or a training log goes to the warehouse.
-- A row the warehouse cannot read is skipped with a warning, so syncing never fails.
create or replace function warehouse.on_user_data() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  begin
    if tg_op = 'DELETE' then
      if old.key like 'game:%' then
        delete from warehouse.games where user_id = old.user_id and game_id = substr(old.key, 6);
      end if;
      return old;
    end if;
    if new.key like 'game:%' and jsonb_typeof(new.value) = 'object' then
      perform warehouse.load_game(new.user_id, new.value);
    elsif new.key ~ '^ls:chess-coach\.log-\d{4}-\d{2}$' and new.value ? 'v' then
      perform warehouse.load_attempts(new.user_id, (new.value->>'v')::jsonb);
    end if;
  exception when others then
    raise warning 'warehouse skipped %: %', new.key, sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists to_warehouse on public.user_data;
create trigger to_warehouse after insert or update or delete on public.user_data
  for each row execute function warehouse.on_user_data();

-- Fill the warehouse from everything already saved (the trigger only sees new saves).
create or replace function warehouse.rebuild() returns integer
  language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  for r in select user_id, key, value from public.user_data
           where key like 'game:%' or key ~ '^ls:chess-coach\.log-\d{4}-\d{2}$' loop
    begin
      if r.key like 'game:%' then perform warehouse.load_game(r.user_id, r.value);
      else perform warehouse.load_attempts(r.user_id, (r.value->>'v')::jsonb); end if;
      n := n + 1;
    exception when others then
      raise warning 'warehouse skipped %: %', r.key, sqlerrm;
    end;
  end loop;
  return n;
end $$;
revoke all on function warehouse.rebuild() from public, anon, authenticated;

-- ------------------------------------------------------------------ the Stats page
-- Each function returns the signed-in person's own numbers as JSON rows.
-- tz is the browser's time zone, e.g. 'Europe/Amsterdam'.

create or replace function public.stats_summary() returns json
  language sql stable security definer set search_path = ''
as $$
  with g as (select * from warehouse.games where user_id = (select auth.uid())),
  per_game as (
    select g.game_id, count(m.mistake_id) as n
    from g left join warehouse.mistakes m on m.user_id = g.user_id and m.game_id = g.game_id
    group by g.game_id
  )
  select json_build_object(
    'games', (select count(*) from g),
    'wins', (select count(*) from g where result = 'Win'),
    'draws', (select count(*) from g where result = 'Draw'),
    'losses', (select count(*) from g where result = 'Loss'),
    'score', (select round(100 * avg(score)) from g),
    'mistakes_per_game', (select round(avg(n), 1) from per_game),
    'first', (select min(played_at) from g),
    'last', (select max(played_at) from g),
    'attempts', (select count(*) from warehouse.training_attempts where user_id = (select auth.uid())));
$$;

-- Win rate per opening family, best represented first, with the moves most of
-- those games started with (for the little board).
create or replace function public.stats_openings(min_games integer default 2) returns json
  language sql stable security definer set search_path = ''
as $$
  with g as (
    select g.*, o.family, o.name
    from warehouse.games g join warehouse.openings o using (opening_id)
    where g.user_id = (select auth.uid())
  ),
  starts as (
    select g.game_id, string_agg(m.san, ' ' order by m.ply) as line
    from g join warehouse.moves m on m.user_id = g.user_id and m.game_id = g.game_id and m.ply <= 6
    group by g.game_id
  ),
  fam as (
    select family, colour,
           count(*) as games,
           count(*) filter (where result = 'Win') as wins,
           count(*) filter (where result = 'Draw') as draws,
           count(*) filter (where result = 'Loss') as losses,
           round(100 * avg(score)) as score,
           mode() within group (order by s.line) as line,
           round(avg((select count(*) from warehouse.mistakes x
                      where x.user_id = g.user_id and x.game_id = g.game_id)), 1) as mistakes
    from g left join starts s using (game_id)
    group by family, colour
    having count(*) >= min_games
  )
  select coalesce(json_agg(fam order by games desc, score desc), '[]') from fam;
$$;

-- Score by the hour you started playing, in four parts of the day, plus by weekday.
create or replace function public.stats_time_of_day(tz text default 'UTC') returns json
  language sql stable security definer set search_path = ''
as $$
  with g as (
    select score, result, (played_at at time zone tz) as local
    from warehouse.games where user_id = (select auth.uid()) and played_at is not null
  )
  select json_build_object(
    'parts', (select coalesce(json_agg(p order by p.ord), '[]') from (
      select case when extract(hour from local) between 6 and 11 then 1
                  when extract(hour from local) between 12 and 17 then 2
                  when extract(hour from local) between 18 and 23 then 3 else 4 end as ord,
             case when extract(hour from local) between 6 and 11 then 'Morning'
                  when extract(hour from local) between 12 and 17 then 'Afternoon'
                  when extract(hour from local) between 18 and 23 then 'Evening' else 'Night' end as part,
             count(*) as games, round(100 * avg(score)) as score,
             count(*) filter (where result = 'Win') as wins,
             count(*) filter (where result = 'Draw') as draws,
             count(*) filter (where result = 'Loss') as losses
      from g group by 1, 2) p),
    'days', (select coalesce(json_agg(d order by d.dow), '[]') from (
      select extract(isodow from local)::int as dow, to_char(local, 'Dy') as day,
             count(*) as games, round(100 * avg(score)) as score
      from g group by 1, 2) d));
$$;

-- Score against stronger and weaker opponents, in steps of 100 rating points.
create or replace function public.stats_rating_gap() returns json
  language sql stable security definer set search_path = ''
as $$
  with g as (
    select score, result, greatest(-300, least(300, round((opp_rating - my_rating) / 100.0) * 100))::int as gap
    from warehouse.games
    where user_id = (select auth.uid()) and my_rating is not null and opp_rating is not null
  )
  select coalesce(json_agg(b order by b.gap), '[]') from (
    select gap, count(*) as games, round(100 * avg(score)) as score,
           count(*) filter (where result = 'Win') as wins,
           count(*) filter (where result = 'Draw') as draws,
           count(*) filter (where result = 'Loss') as losses
    from g group by gap) b;
$$;

-- Mistakes per game in each phase, overall and month by month.
create or replace function public.stats_phases() returns json
  language sql stable security definer set search_path = ''
as $$
  with g as (select * from warehouse.games where user_id = (select auth.uid())),
  m as (select x.*, date_trunc('month', g.played_at) as month
        from warehouse.mistakes x join g using (user_id, game_id)),
  phases as (select unnest(array['opening', 'middlegame', 'endgame']) as phase)
  select json_build_object(
    'overall', (select json_agg(json_build_object(
        'phase', p.phase,
        'per_game', round((select count(*) from m where m.phase = p.phase)::numeric / nullif((select count(*) from g), 0), 2),
        'blunders', (select count(*) from m where m.phase = p.phase and m.severity = 'Blunder'),
        'mistakes', (select count(*) from m where m.phase = p.phase))) from phases p),
    'tags', (select coalesce(json_agg(t order by t.n desc), '[]') from (
        select tag, count(*) as n from m where tag is not null and tag <> '' group by tag order by n desc limit 6) t),
    'months', (select coalesce(json_agg(mm order by mm.month), '[]') from (
        select to_char(gm.month, 'YYYY-MM') as month, gm.games,
               round(count(*) filter (where m.phase = 'opening')::numeric / gm.games, 2) as opening,
               round(count(*) filter (where m.phase = 'middlegame')::numeric / gm.games, 2) as middlegame,
               round(count(*) filter (where m.phase = 'endgame')::numeric / gm.games, 2) as endgame
        from (select date_trunc('month', played_at) as month, count(*) as games from g
              where played_at is not null group by 1) gm
        left join m on m.month = gm.month
        group by gm.month, gm.games) mm));
$$;

-- Your rating game by game for the speed you play most, with a 10-game moving average.
create or replace function public.stats_rating_trend() returns json
  language sql stable security definer set search_path = ''
as $$
  with main as (
    select site, speed from warehouse.games
    where user_id = (select auth.uid()) and my_rating is not null and speed <> ''
    group by site, speed order by count(*) desc limit 1
  ),
  g as (
    select played_at, my_rating, result,
           round(avg(my_rating) over (order by played_at rows between 9 preceding and current row)) as avg10,
           my_rating - lag(my_rating) over (order by played_at) as change
    from warehouse.games join main using (site, speed)
    where user_id = (select auth.uid()) and my_rating is not null and played_at is not null
  )
  select json_build_object(
    'site', (select site from main), 'speed', (select speed from main),
    'points', (select coalesce(json_agg(g order by played_at), '[]') from g));
$$;

-- How you use your clock: seconds per move by stage of the game, and how many
-- mistakes came with little time left.
create or replace function public.stats_clock() returns json
  language sql stable security definer set search_path = ''
as $$
  with g as (select * from warehouse.games where user_id = (select auth.uid())),
  spent as (
    -- A player's clock is every second half-move, so look two plies back.
    select m.move_no, m.clock_s,
           lag(m.clock_s) over (partition by m.game_id order by m.ply) as before,
           m.mine, g.time_control
    from (select * from warehouse.moves where user_id = (select auth.uid()) and mine) m
    join g using (user_id, game_id)
  ),
  per as (
    select move_no, greatest(0, before - clock_s
             + coalesce(nullif(split_part(time_control, '+', 2), '')::numeric, 0)) as s
    from spent where clock_s is not null and before is not null
  )
  select json_build_object(
    'stages', (select coalesce(json_agg(x order by x.ord), '[]') from (
        select case when move_no <= 10 then 1 when move_no <= 25 then 2 when move_no <= 40 then 3 else 4 end as ord,
               case when move_no <= 10 then 'Moves 1-10' when move_no <= 25 then 'Moves 11-25'
                    when move_no <= 40 then 'Moves 26-40' else 'Move 41+' end as stage,
               round(avg(s), 1) as seconds, count(*) as moves
        from per group by 1, 2) x),
    'low_clock', (select json_build_object(
        'under_30s', count(*) filter (where x.clock_s < 30),
        'all', count(*))
      from warehouse.mistakes x join g using (user_id, game_id) where x.clock_s is not null));
$$;

-- Training week by week next to your games that week: does practising more go
-- with fewer mistakes and a rising rating?
create or replace function public.stats_training(tz text default 'UTC') returns json
  language sql stable security definer set search_path = ''
as $$
  with a as (
    select date_trunc('week', at at time zone tz) as week, kind, ok
    from warehouse.training_attempts where user_id = (select auth.uid())
  ),
  g as (
    select date_trunc('week', played_at at time zone tz) as week, played_at, my_rating, game_id, user_id, site, speed,
           first_value(my_rating) over w as first_r, last_value(my_rating) over w as last_r
    from warehouse.games
    where user_id = (select auth.uid()) and played_at is not null
    window w as (partition by date_trunc('week', played_at at time zone tz), site, speed order by played_at
                 rows between unbounded preceding and unbounded following)
  ),
  weeks as (
    select week from a union select week from g
  ),
  w as (
    select wk.week,
           (select count(*) from a where a.week = wk.week) as attempts,
           (select round(100 * avg(ok::int)) from a where a.week = wk.week) as solved,
           (select count(*) from g where g.week = wk.week) as games,
           (select round(count(x.mistake_id)::numeric / nullif(count(distinct g.game_id), 0), 2)
              from g left join warehouse.mistakes x using (user_id, game_id) where g.week = wk.week) as mistakes,
           (select sum(d) from (select distinct site, speed, last_r - first_r as d from g
              where g.week = wk.week and first_r is not null) q) as rating_change
    from weeks wk
  ),
  ranked as (
    select w.*, ntile(2) over (order by attempts) as half from w where games > 0
  )
  select json_build_object(
    'weeks', (select coalesce(json_agg(json_build_object('week', to_char(week, 'YYYY-MM-DD'), 'attempts', attempts,
        'solved', solved, 'games', games, 'mistakes', mistakes, 'rating_change', rating_change) order by week), '[]') from w),
    'kinds', (select coalesce(json_agg(k order by k.n desc), '[]') from (
        select kind, count(*) as n, round(100 * avg(ok::int)) as solved from a group by kind) k),
    'compare', (select case when count(*) >= 4 then json_build_object(
        'more', json_build_object('weeks', count(*) filter (where half = 2),
            'mistakes', round(avg(mistakes) filter (where half = 2), 2),
            'attempts', round(avg(attempts) filter (where half = 2))),
        'less', json_build_object('weeks', count(*) filter (where half = 1),
            'mistakes', round(avg(mistakes) filter (where half = 1), 2),
            'attempts', round(avg(attempts) filter (where half = 1))),
        'correlation', round(corr(attempts, mistakes)::numeric, 2)) end from ranked));
$$;

do $$
declare f text;
begin
  foreach f in array array['stats_summary()', 'stats_openings(integer)', 'stats_time_of_day(text)',
      'stats_rating_gap()', 'stats_phases()', 'stats_rating_trend()', 'stats_clock()', 'stats_training(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

select warehouse.rebuild() as rows_loaded;
