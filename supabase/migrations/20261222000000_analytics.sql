-- e4c5.org analytics layer, on top of the warehouse (20261221000000_warehouse.sql).
-- Paste into the Supabase SQL Editor and press Run. Safe to run more than once.
--
--   analytics.dim_date        calendar dimension, one row per day 2000-2035
--   analytics.fact_games      one row per game with its date key, opening and mistake counts
--   analytics.mart_daily      materialized view: per player per day, games + training together,
--                             refreshed every night at 03:15 UTC by pg_cron (where available)
--   public.stats_streaks()          win/loss streaks and training-day streaks (gaps and islands)
--   public.stats_opening_tree()     the openings you play as a move tree (recursive CTE)
--   public.stats_head_to_head()     record against each opponent you met more than once
--   public.stats_rating_months()    first, last and peak rating per month and speed
--   public.stats_clock_pressure()   time per move percentiles and mistakes by clock left
--   public.stats_weak_openings()    openings ranked by evidence (Wilson interval) + the course to study next
--   public.stats_training_effect()  mistakes before and after you started each course (is training working?)
--   public.stats_plan()             a personalised plan: ranked next steps spread over the week
--   warehouse.data_quality()        checks that report broken or suspicious rows (admins only)

create schema if not exists analytics;
revoke all on schema analytics from public, anon, authenticated;

-- ------------------------------------------------------------------ indexes the queries below lean on
create index if not exists games_user_opening on warehouse.games (user_id, opening_id);
create index if not exists games_user_opponent on warehouse.games (user_id, lower(opponent));
create index if not exists mistakes_user_phase on warehouse.mistakes (user_id, phase);

-- ------------------------------------------------------------------ date dimension
create table if not exists analytics.dim_date (
  date_key integer primary key,          -- 20261222
  day date not null unique,
  year smallint not null,
  quarter smallint not null,
  month smallint not null,
  month_name text not null,
  iso_year smallint not null,
  iso_week smallint not null,
  iso_dow smallint not null,             -- 1 = Monday
  day_name text not null,
  is_weekend boolean not null
);

insert into analytics.dim_date
select to_char(d, 'YYYYMMDD')::int, d, extract(year from d), extract(quarter from d), extract(month from d),
       to_char(d, 'FMMonth'), extract(isoyear from d), extract(week from d), extract(isodow from d),
       to_char(d, 'FMDay'), extract(isodow from d) in (6, 7)
from generate_series(date '2000-01-01', date '2035-12-31', interval '1 day') as g(d)
on conflict (date_key) do nothing;

-- ------------------------------------------------------------------ fact table (a view, always current)
create or replace view analytics.fact_games as
select g.user_id,
       g.game_id,
       to_char(g.played_at at time zone 'UTC', 'YYYYMMDD')::int as date_key,
       g.played_at,
       g.site,
       g.speed,
       g.colour,
       g.result,
       g.score,
       g.my_rating,
       g.opp_rating,
       g.opp_rating - g.my_rating as rating_gap,
       lower(g.opponent) as opponent,
       o.family as opening_family,
       o.name as opening_name,
       o.eco,
       g.half_moves,
       coalesce(m.mistakes, 0) as mistakes,
       coalesce(m.blunders, 0) as blunders,
       coalesce(m.opening_mistakes, 0) as opening_mistakes,
       coalesce(m.middlegame_mistakes, 0) as middlegame_mistakes,
       coalesce(m.endgame_mistakes, 0) as endgame_mistakes
from warehouse.games g
left join warehouse.openings o using (opening_id)
left join lateral (
  select count(*) as mistakes,
         count(*) filter (where x.severity = 'Blunder') as blunders,
         count(*) filter (where x.phase = 'opening') as opening_mistakes,
         count(*) filter (where x.phase = 'middlegame') as middlegame_mistakes,
         count(*) filter (where x.phase = 'endgame') as endgame_mistakes
  from warehouse.mistakes x
  where x.user_id = g.user_id and x.game_id = g.game_id
) m on true;
revoke all on analytics.fact_games from public, anon, authenticated;

-- ------------------------------------------------------------------ daily mart
-- Games and training side by side, one row per player per day on which either happened.
-- rating_close is the rating of the day's last game in the player's most played speed.
drop materialized view if exists analytics.mart_daily;
create materialized view analytics.mart_daily as
with games_day as (
  select user_id, (played_at at time zone 'UTC')::date as day,
         count(*) as games,
         count(*) filter (where result = 'Win') as wins,
         count(*) filter (where result = 'Draw') as draws,
         count(*) filter (where result = 'Loss') as losses,
         avg(score) as score,
         sum(mistakes) as mistakes,
         sum(blunders) as blunders
  from analytics.fact_games
  where played_at is not null
  group by 1, 2
),
main_speed as (
  select distinct on (user_id) user_id, site, speed
  from warehouse.games
  where my_rating is not null and speed <> ''
  group by user_id, site, speed
  order by user_id, count(*) desc
),
rating_day as (
  select distinct on (g.user_id, (g.played_at at time zone 'UTC')::date)
         g.user_id, (g.played_at at time zone 'UTC')::date as day, g.my_rating as rating_close
  from warehouse.games g join main_speed s using (user_id, site, speed)
  where g.played_at is not null and g.my_rating is not null
  order by g.user_id, (g.played_at at time zone 'UTC')::date, g.played_at desc
),
training_day as (
  select user_id, (at at time zone 'UTC')::date as day,
         count(*) as attempts,
         count(*) filter (where ok) as attempts_ok,
         round(sum(coalesce(ms, 0)) / 60000.0, 1) as minutes_trained
  from warehouse.training_attempts
  group by 1, 2
)
select coalesce(g.user_id, t.user_id) as user_id,
       coalesce(g.day, t.day) as day,
       to_char(coalesce(g.day, t.day), 'YYYYMMDD')::int as date_key,
       coalesce(g.games, 0) as games,
       coalesce(g.wins, 0) as wins,
       coalesce(g.draws, 0) as draws,
       coalesce(g.losses, 0) as losses,
       round(g.score, 3) as score,
       coalesce(g.mistakes, 0) as mistakes,
       coalesce(g.blunders, 0) as blunders,
       r.rating_close,
       coalesce(t.attempts, 0) as attempts,
       coalesce(t.attempts_ok, 0) as attempts_ok,
       coalesce(t.minutes_trained, 0) as minutes_trained
from games_day g
full join training_day t on t.user_id = g.user_id and t.day = g.day
left join rating_day r on r.user_id = coalesce(g.user_id, t.user_id) and r.day = coalesce(g.day, t.day);

-- The unique index lets the nightly refresh run concurrently (readers are never blocked).
create unique index if not exists mart_daily_key on analytics.mart_daily (user_id, day);
revoke all on analytics.mart_daily from public, anon, authenticated;

create or replace function analytics.refresh() returns void
  language plpgsql security definer set search_path = ''
as $$
begin
  refresh materialized view concurrently analytics.mart_daily;
end $$;
revoke all on function analytics.refresh() from public, anon, authenticated;

-- Nightly refresh with pg_cron where the extension exists (Supabase has it; a plain
-- Postgres, such as the test run, skips this).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;   -- as Supabase installs it
    perform cron.unschedule(jobid) from cron.job where jobname = 'e4c5-refresh-mart-daily';
    perform cron.schedule('e4c5-refresh-mart-daily', '15 3 * * *', 'select analytics.refresh()');
  end if;
end $$;

-- ------------------------------------------------------------------ streaks (gaps and islands)
create or replace function public.stats_streaks() returns json
  language sql stable security definer set search_path = ''
as $$
  with g as (
    select result, played_at,
           -- Each run of equal results gets the same island number.
           row_number() over (order by played_at) - row_number() over (partition by result order by played_at) as island
    from warehouse.games
    where user_id = (select auth.uid()) and played_at is not null
  ),
  runs as (
    select result, count(*) as length, min(played_at) as started, max(played_at) as ended
    from g group by result, island
  ),
  latest as (select result, length from runs order by ended desc limit 1),
  days as (
    select distinct (at at time zone 'UTC')::date as day
    from warehouse.training_attempts where user_id = (select auth.uid())
  ),
  day_runs as (
    select min(day) as first_day, max(day) as last_day, count(*) as length
    from (select day, day - (row_number() over (order by day))::int as island from days) d
    group by island
  )
  select json_build_object(
    'current', (select json_build_object('result', result, 'length', length) from latest),
    'longest_win', coalesce((select max(length) from runs where result = 'Win'), 0),
    'longest_loss', coalesce((select max(length) from runs where result = 'Loss'), 0),
    'longest_unbeaten', coalesce((
      select max(n) from (
        select count(*) as n
        from (select result, row_number() over (order by played_at)
                     - row_number() over (partition by result = 'Loss' order by played_at) as island
              from g) u
        where result <> 'Loss' group by island) x), 0),
    'training_days_longest', coalesce((select max(length) from day_runs), 0),
    'training_days_current', coalesce((
      select length from day_runs
      where last_day >= (now() at time zone 'UTC')::date - 1
      order by last_day desc limit 1), 0));
$$;

-- ------------------------------------------------------------------ opening tree (recursive CTE)
-- Every line you played from the first move, as deep as `depth` half-moves, kept while
-- at least `min_games` games went that way. colour: 'w' or 'b'.
create or replace function public.stats_opening_tree(side text default 'w', depth integer default 8, min_games integer default 2)
  returns table (ply integer, line text, games bigint, score numeric, wins bigint, draws bigint, losses bigint)
  language sql stable security definer set search_path = ''
as $$
  with recursive mine as (
    select game_id, user_id, result, score
    from warehouse.games
    where user_id = (select auth.uid()) and colour = side
  ),
  walk as (
    select m.game_id, m.user_id, 1 as ply, m.san::text as line
    from warehouse.moves m join mine g using (user_id, game_id)
    where m.ply = 1
    union all
    select w.game_id, w.user_id, w.ply + 1, w.line || ' ' || m.san
    from walk w
    join warehouse.moves m on m.user_id = w.user_id and m.game_id = w.game_id and m.ply = w.ply + 1
    where w.ply < least(depth, 30)
  )
  select w.ply, w.line, count(*), round(100 * avg(g.score)),
         count(*) filter (where g.result = 'Win'),
         count(*) filter (where g.result = 'Draw'),
         count(*) filter (where g.result = 'Loss')
  from walk w join mine g using (user_id, game_id)
  group by w.ply, w.line
  having count(*) >= min_games
  order by w.line;
$$;

-- ------------------------------------------------------------------ head to head
create or replace function public.stats_head_to_head(min_games integer default 2)
  returns table (opponent text, games bigint, wins bigint, draws bigint, losses bigint, score numeric,
                 avg_gap numeric, last_played timestamptz, rank bigint)
  language sql stable security definer set search_path = ''
as $$
  select f.opponent, count(*), count(*) filter (where result = 'Win'), count(*) filter (where result = 'Draw'),
         count(*) filter (where result = 'Loss'), round(100 * avg(score)), round(avg(rating_gap)),
         max(played_at), dense_rank() over (order by count(*) desc)
  from analytics.fact_games f
  where f.user_id = (select auth.uid()) and f.opponent <> ''
  group by f.opponent
  having count(*) >= min_games
  order by count(*) desc, max(played_at) desc;
$$;

-- ------------------------------------------------------------------ rating by month
create or replace function public.stats_rating_months()
  returns table (site text, speed text, month date, games bigint, first_rating integer, last_rating integer,
                 peak integer, change integer, change_vs_last_month integer)
  language sql stable security definer set search_path = ''
as $$
  with g as (
    select site, speed, date_trunc('month', played_at at time zone 'UTC')::date as month, played_at, my_rating
    from warehouse.games
    where user_id = (select auth.uid()) and my_rating is not null and played_at is not null and speed <> ''
  ),
  m as (
    select distinct site, speed, month,
           count(*) over w as games,
           first_value(my_rating) over (w order by played_at rows between unbounded preceding and unbounded following) as first_rating,
           last_value(my_rating) over (w order by played_at rows between unbounded preceding and unbounded following) as last_rating,
           max(my_rating) over w as peak
    from g
    window w as (partition by site, speed, month)
  )
  select site, speed, month, games, first_rating, last_rating, peak, last_rating - first_rating,
         last_rating - lag(last_rating) over (partition by site, speed order by month)
  from m
  order by site, speed, month;
$$;

-- ------------------------------------------------------------------ clock pressure
create or replace function public.stats_clock_pressure() returns json
  language sql stable security definer set search_path = ''
as $$
  with spent as (
    select greatest(0, lag(m.clock_s) over (partition by m.game_id order by m.ply) - m.clock_s
             + coalesce(nullif(split_part(g.time_control, '+', 2), '')::numeric, 0)) as s
    from warehouse.moves m
    join warehouse.games g using (user_id, game_id)
    where m.user_id = (select auth.uid()) and m.mine and m.clock_s is not null
  ),
  bucketed as (
    select case when clock_s < 10 then 'under 10s' when clock_s < 30 then '10-30s'
                when clock_s < 60 then '30-60s' else 'over 60s' end as clock_left,
           case when clock_s < 10 then 1 when clock_s < 30 then 2 when clock_s < 60 then 3 else 4 end as ord,
           severity
    from warehouse.mistakes
    where user_id = (select auth.uid()) and clock_s is not null
  )
  select json_build_object(
    'seconds_per_move', (select json_build_object(
        'p25', round(percentile_cont(0.25) within group (order by s)::numeric, 1),
        'median', round(percentile_cont(0.5) within group (order by s)::numeric, 1),
        'p90', round(percentile_cont(0.9) within group (order by s)::numeric, 1))
      from spent where s is not null),
    'mistakes_by_clock', (select coalesce(json_agg(b order by b.ord), '[]') from (
        select ord, clock_left, count(*) as mistakes, count(*) filter (where severity = 'Blunder') as blunders
        from bucketed group by ord, clock_left) b));
$$;

-- ------------------------------------------------------------------ courses and what they train
-- Which part of the game each course (or practice area) works on, and for opening
-- courses which openings it covers (a regular expression on the opening family, per colour).
-- Mirrors OPENINGS in recommend.js.
create table if not exists analytics.course_topics (
  course_id text primary key,
  phase text,                            -- opening | middlegame | endgame | null = the whole game
  colour char(1),                        -- w | b for opening courses
  families text,                         -- regex on warehouse.openings.family
  priority smallint not null default 5   -- lower wins when several courses fit an opening
);
insert into analytics.course_topics (course_id, phase, colour, families, priority) values
  ('rep-open-sicilian', 'opening', 'w', 'Sicilian', 1),
  ('sicilian-dragon', 'opening', 'b', 'Sicilian', 1),
  ('rep-ruy', 'opening', 'w', 'Ruy Lopez', 1),
  ('rep-e5', 'opening', 'b', 'Ruy Lopez|Italian|Petrov|King''s Gambit|Scotch|Vienna', 1),
  ('rep-e4', 'opening', 'w', 'Italian|Petrov|King''s Gambit|French|Caro-Kann|Scandinavian|Scotch|Vienna|Pirc|Alekhine', 2),
  ('e4-starter', 'opening', 'w', 'Italian|Petrov|French|Caro-Kann|Scandinavian', 3),
  ('rep-french', 'opening', 'b', 'French', 1),
  ('rep-caro', 'opening', 'b', 'Caro-Kann', 1),
  ('rep-scandi', 'opening', 'b', 'Scandinavian', 1),
  ('rep-d4', 'opening', 'w', 'King''s Indian|Queen''s Gambit|Nimzo|Slav|Grunfeld|Gr.nfeld', 2),
  ('rep-kid', 'opening', 'b', 'King''s Indian', 1),
  ('rep-london', 'opening', 'w', 'London|Queen''s Pawn|Queen''s pawn', 1),
  ('rep-qgd', 'opening', 'b', 'London|Queen''s Pawn|Queen''s pawn|Queen''s Gambit|Nimzo', 1),
  ('rep-english', 'opening', 'w', 'English', 1),
  ('tactics-double', 'middlegame', null, null, 5),
  ('tactics-king', 'middlegame', null, null, 5),
  ('tactics-mates', 'middlegame', null, null, 5),
  ('endgame-pawns', 'endgame', null, null, 5),
  ('endgame-pieces', 'endgame', null, null, 5),
  ('endgame-rooks', 'endgame', null, null, 5),
  ('endgame-essentials', 'endgame', null, null, 5),
  ('endgame-five-pawns', 'endgame', null, null, 5),
  ('endgames', 'endgame', null, null, 5),        -- the Endgames page (scenarios played out)
  ('puzzles', null, null, null, 5)                -- puzzles from your own games
on conflict (course_id) do update set phase = excluded.phase, colour = excluded.colour,
  families = excluded.families, priority = excluded.priority;
revoke all on analytics.course_topics from public, anon, authenticated;

-- What a training attempt worked on: the course id in front of "/" in its ref,
-- or the practice area for endgames and puzzles.
create or replace function analytics.topic_of(kind text, ref text) returns text
  language sql immutable set search_path = ''
as $$
  select case
    when kind in ('course', 'learn', 'quiz', 'book') and position('/' in ref) > 0 then split_part(ref, '/', 1)
    when kind = 'endgame' then 'endgames'
    when kind = 'puzzle' then 'puzzles'
    when kind = 'routine' then 'routine'
    else null end;
$$;

-- ------------------------------------------------------------------ weak openings, ranked by evidence
-- Per opening family and colour played at least `min_games` times: score, mistakes a game,
-- and a 95% Wilson interval for the score. Ranked by the interval's upper end, so an
-- opening only ranks as weak when even the optimistic reading of the games is poor
-- (three unlucky games do not outrank thirty bad ones). The top row's course is the
-- next course to study.
create or replace function public.stats_weak_openings(min_games integer default 5)
  returns table (rank bigint, family text, colour char(1), games bigint, score numeric,
                 score_low numeric, score_high numeric, mistakes_per_game numeric,
                 opening_mistakes_per_game numeric, mistakes_vs_usual numeric,
                 course_id text, studied boolean)
  language sql stable security definer set search_path = ''
as $$
  with f as (
    select * from analytics.fact_games where user_id = (select auth.uid()) and opening_family is not null
  ),
  usual as (select avg(mistakes) as m, stddev_samp(mistakes) as sd from f),
  per as (
    select opening_family as family, colour, count(*) as n, avg(score) as p,
           avg(mistakes) as mpg, avg(opening_mistakes) as ompg
    from f group by opening_family, colour
    having count(*) >= min_games
  ),
  wilson as (
    -- z = 1.96 for 95%
    select per.*,
           (p + 1.9208 / n - 1.96 * sqrt(p * (1 - p) / n + 0.9604 / (n * n))) / (1 + 3.8416 / n) as lo,
           (p + 1.9208 / n + 1.96 * sqrt(p * (1 - p) / n + 0.9604 / (n * n))) / (1 + 3.8416 / n) as hi
    from per
  ),
  pick as (
    select distinct on (w.family, w.colour) w.family, w.colour, t.course_id
    from wilson w join analytics.course_topics t
      on t.phase = 'opening' and t.colour = w.colour and w.family ~* t.families
    order by w.family, w.colour, t.priority
  ),
  studied as (
    select distinct analytics.topic_of(kind, ref) as course_id
    from warehouse.training_attempts where user_id = (select auth.uid())
  )
  select dense_rank() over (order by w.hi, w.mpg desc),
         w.family, w.colour, w.n, round(100 * w.p), round(100 * w.lo), round(100 * w.hi),
         round(w.mpg, 2), round(w.ompg, 2),
         round((w.mpg - u.m) / nullif(u.sd, 0), 2),
         p.course_id, p.course_id in (select course_id from studied)
  from wilson w cross join usual u
  left join pick p on p.family = w.family and p.colour = w.colour
  order by 1;
$$;

-- ------------------------------------------------------------------ is training working?
-- For each course or practice area you trained: your games in the `window_days` before the
-- first session and in the same span after it, counting mistakes only where that training
-- applies (an opening course: the opening phase of games in its openings; an endgame
-- course: the endgame phase; puzzles: everything). Needs `min_games` on both sides for a verdict.
create or replace function public.stats_training_effect(window_days integer default 30, min_games integer default 3)
  returns table (topic text, phase text, attempts bigint, solved numeric, first_studied timestamptz,
                 games_before bigint, games_after bigint, mistakes_before numeric, mistakes_after numeric,
                 change numeric, score_before numeric, score_after numeric, verdict text)
  language sql stable security definer set search_path = ''
as $$
  with a as (
    select analytics.topic_of(kind, ref) as topic, at, ok
    from warehouse.training_attempts where user_id = (select auth.uid())
  ),
  topics as (
    select a.topic, t.phase, t.colour, t.families, count(*) as attempts,
           round(100 * avg(a.ok::int)) as solved, min(a.at) as first_at
    from a join analytics.course_topics t on t.course_id = a.topic
    group by a.topic, t.phase, t.colour, t.families
  ),
  g as (
    select t.topic, f.played_at, f.score,
           case when f.played_at < t.first_at then 'before' else 'after' end as side,
           case t.phase when 'opening' then f.opening_mistakes when 'middlegame' then f.middlegame_mistakes
                        when 'endgame' then f.endgame_mistakes else f.mistakes end as relevant
    from topics t
    join analytics.fact_games f on f.user_id = (select auth.uid())
     and f.played_at between t.first_at - make_interval(days => window_days) and t.first_at + make_interval(days => window_days)
     and (t.phase is distinct from 'opening' or (f.colour = t.colour and f.opening_family ~* t.families))
  ),
  sides as (
    select topic,
           count(*) filter (where side = 'before') as nb, count(*) filter (where side = 'after') as na,
           avg(relevant) filter (where side = 'before') as mb, avg(relevant) filter (where side = 'after') as ma,
           avg(score) filter (where side = 'before') as sb, avg(score) filter (where side = 'after') as sa
    from g group by topic
  )
  select t.topic, t.phase, t.attempts, t.solved, t.first_at,
         coalesce(s.nb, 0), coalesce(s.na, 0), round(s.mb, 2), round(s.ma, 2), round(s.ma - s.mb, 2),
         round(100 * s.sb), round(100 * s.sa),
         case when coalesce(s.nb, 0) < min_games or coalesce(s.na, 0) < min_games then 'not enough games yet'
              when s.ma < s.mb then 'fewer mistakes since'
              when s.ma > s.mb then 'more mistakes since'
              else 'no change' end
  from topics t left join sides s using (topic)
  order by t.first_at;
$$;

-- ------------------------------------------------------------------ the personalised plan
-- Everything above turned into next steps. Candidate steps, each with a weight from the
-- evidence behind it:
--   opening      your weakest opening (stats_weak_openings) and the course for it
--   phase        the phase that costs you the most mistakes, with a course for that phase
--   keep         training that is followed by fewer mistakes (stats_training_effect)
--   switch       training that is not, swapped for puzzles from your own games in that phase
--   puzzles      puzzles from your own games that are due for review
--   book         a book whose chapter puzzles you mostly got wrong lately
--   clock        many mistakes with under 30 seconds left
-- The best five are spread over `days` days: a step with twice the weight comes up twice
-- as often, and the top step comes first.
create or replace function public.stats_plan(days integer default 7)
  returns table (day integer, step text, focus text, course_id text, why text, weight numeric)
  language sql stable security definer set search_path = ''
as $$
  with me as (select (select auth.uid()) as uid),
  f as (select * from analytics.fact_games, me where user_id = me.uid),
  totals as (
    select count(*) as games,
           sum(opening_mistakes) as op, sum(middlegame_mistakes) as mid, sum(endgame_mistakes) as eg,
           nullif(sum(mistakes), 0) as allm
    from f
  ),
  phases as (
    select phase, n, n::numeric / t.allm as share
    from totals t, lateral (values ('opening', t.op), ('middlegame', t.mid), ('endgame', t.eg)) v(phase, n)
    where t.allm is not null
  ),
  worst_phase as (select * from phases where phase <> 'opening' order by share desc limit 1),
  top_tag as (
    select x.tag, count(*) as n
    from warehouse.mistakes x, me where x.user_id = me.uid and x.tag is not null and x.tag <> ''
    group by x.tag order by n desc limit 1
  ),
  ranked as (select * from public.stats_weak_openings(3)),
  effect as (select * from public.stats_training_effect(30, 3)),
  weak as (
    select w.*, e.verdict
    from ranked w left join effect e on e.topic = w.course_id
    where w.course_id is not null and w.score < 50 order by w.rank limit 1
  ),
  -- If you already studied the course for your weakest opening and it did not help,
  -- the opening you score best with for that colour (that has a course) is the way out.
  better as (
    select b.* from ranked b, weak w
    where b.colour = w.colour and b.family <> w.family and b.course_id is not null and b.score > w.score
    order by b.score_low desc limit 1
  ),
  due as (
    select count(*) as n from warehouse.mistakes x, me
    where x.user_id = me.uid and coalesce(x.box, 1) < 5 and x.due <= (now() at time zone 'UTC')::date
  ),
  -- Books: chapter puzzles and idea questions you mostly got wrong (book refs are
  -- "<book id>/<line id>", ".idea" for the multiple choice before a puzzle).
  books as (
    select analytics.topic_of(a.kind, a.ref) as book, count(*) as n, round(100 * avg(a.ok::int)) as solved
    from warehouse.training_attempts a, me
    where a.user_id = me.uid and a.kind = 'book'
    group by 1 having count(*) >= 3 and avg(a.ok::int) < 0.7
  ),
  clock as (
    select count(*) filter (where x.clock_s < 30)::numeric / nullif(count(*), 0) as share
    from warehouse.mistakes x, me where x.user_id = me.uid and x.clock_s is not null
  ),
  candidates as (
    select 'opening' as step, family || case colour when 'w' then ' as White' else ' as Black' end as focus,
           course_id,
           format('You score %s%% in %s games, with %s mistakes a game', score, games, mistakes_per_game) as why,
           round(least(4, (50 - score) / 10.0 + greatest(0, coalesce(mistakes_vs_usual, 0))), 2) as weight
    from weak
    where verdict is null or verdict in ('fewer mistakes since', 'not enough games yet')
    union all
    select 'change-opening', b.family || case b.colour when 'w' then ' as White' else ' as Black' end, b.course_id,
           format('The %s course has not helped yet (%s%% in %s games); you score %s%% with %s', w.course_id, w.score,
                  w.games, b.score, b.family),
           round(least(4, (50 - w.score) / 10.0 + 1), 2)
    from weak w join better b on true
    where w.verdict in ('more mistakes since', 'no change')
    union all
    select 'phase', initcap(p.phase),
           case when p.phase = 'endgame' then
                  (select t.course_id from analytics.course_topics t
                   where t.phase = 'endgame' and t.course_id like 'endgame-%'
                   order by (select count(*) from warehouse.training_attempts a, me
                             where a.user_id = me.uid and analytics.topic_of(a.kind, a.ref) = t.course_id), t.course_id
                   limit 1)
                when (select tag from top_tag) ~* 'fork|double|pin|skewer' then 'tactics-double'
                when (select tag from top_tag) ~* 'mate|back rank|king' then 'tactics-mates'
                else 'tactics-king' end,
           format('%s%% of your mistakes come in the %s', round(100 * p.share), p.phase),
           round(least(4, 5 * p.share), 2)
    from worst_phase p
    union all
    select 'keep', e.topic, e.topic,
           format('%s mistakes a game before, %s since you started', e.mistakes_before, e.mistakes_after),
           round(least(3, 1 + (e.mistakes_before - e.mistakes_after)), 2)
    from effect e where e.verdict = 'fewer mistakes since'
    union all
    -- Training that is followed by more mistakes: something else for the same phase.
    select 'switch', initcap(coalesce(e.phase, 'whole game')),
           case e.phase when 'endgame' then 'endgames'          -- play endings out against the engine
                        when 'opening' then e.topic              -- same course, but its quiz and replies tree
                        else 'puzzles' end,                      -- your own mistakes from that phase
           format('%s has not cut your mistakes yet (%s before, %s since): %s', e.topic, e.mistakes_before,
                  e.mistakes_after, case e.phase when 'endgame' then 'play endings out against the engine instead'
                                                 when 'opening' then 'test yourself with its quiz and replies instead of reading lines'
                                                 else 'practise your own mistakes instead' end),
           1.5
    from effect e where e.verdict = 'more mistakes since' and e.topic <> 'puzzles'
    union all
    select 'switch', 'Puzzles', 'tactics-double',
           format('Puzzles have not cut your mistakes yet (%s before, %s since): try a tactics course instead',
                  e.mistakes_before, e.mistakes_after),
           1.5
    from effect e where e.verdict = 'more mistakes since' and e.topic = 'puzzles'
    union all
    select 'puzzles', 'Your own mistakes', 'puzzles', format('%s puzzles from your games are due', n),
           round(least(3, 0.5 + n / 10.0), 2)
    from due where n > 0
    union all
    select 'book', b.book, b.book,
           format('You got %s%% of %s book puzzles and questions right: read the chapter again and redo them', b.solved, b.n),
           round(least(2.5, 0.5 + (70 - b.solved) / 20.0), 2)
    from (select * from books order by solved limit 1) b
    union all
    select 'clock', 'Time trouble', null,
           format('%s%% of your mistakes came with under 30 seconds left: play one slower game a day', round(100 * share)),
           round(least(3, 6 * share), 2)
    from clock where share >= 0.25
  ),
  top as (
    select c.*, row_number() over (order by weight desc, step) as r
    from candidates c where weight > 0
    order by weight desc, step limit 5
  ),
  -- Repeat each step by its weight (rounded up), then deal the copies out in rounds:
  -- round 1 has every step once in rank order, round 2 the steps that earned a second go, ...
  copies as (
    select t.*, k from top t, generate_series(1, ceil(t.weight)::int) as k
  ),
  dealt as (
    select c.*, row_number() over (order by k, r) as slot from copies c
  )
  , days_of as (
    select d.*, ((slot - 1) % greatest(days, 1) + 1)::int as on_day from dealt d
    where slot <= greatest(days, 1) * 2      -- at most two steps a day
  )
  select on_day, step, focus, course_id, why, weight
  from (select x.*, row_number() over (partition by on_day, step order by slot) as dup from days_of x) y
  where dup = 1                             -- never the same step twice on one day
  order by on_day, r;
$$;

-- ------------------------------------------------------------------ data quality
-- One row per check: how many rows fail it and a few examples. Run by hand:
--   select * from warehouse.data_quality();
create or replace function warehouse.data_quality()
  returns table (check_name text, failing bigint, examples text[])
  language sql stable security definer set search_path = ''
as $$
  select 'games without any moves', count(*), (array_agg(game_id))[1:5]
    from warehouse.games g
    where not exists (select 1 from warehouse.moves m where m.user_id = g.user_id and m.game_id = g.game_id)
  union all
  select 'games without a date', count(*), (array_agg(game_id))[1:5]
    from warehouse.games where played_at is null
  union all
  select 'games dated in the future', count(*), (array_agg(game_id))[1:5]
    from warehouse.games where played_at > now() + interval '1 day'
  union all
  select 'games without ratings', count(*), (array_agg(game_id))[1:5]
    from warehouse.games where my_rating is null or opp_rating is null
  union all
  select 'ratings out of range (100-3500)', count(*), (array_agg(game_id))[1:5]
    from warehouse.games where my_rating not between 100 and 3500 or opp_rating not between 100 and 3500
  union all
  select 'same game saved twice', count(*), (array_agg(game_id))[1:5]
    from (select game_id, count(*) over (partition by user_id, pgn_md5) as n from warehouse.games where pgn_md5 <> '') d
    where n > 1
  union all
  select 'mistakes after the last move', count(*), (array_agg(x.game_id || '/' || x.mistake_id))[1:5]
    from warehouse.mistakes x join warehouse.games g using (user_id, game_id)
    where x.move_no > (g.half_moves + 1) / 2 and g.half_moves > 0
  union all
  select 'mistakes with an unknown phase', count(*), (array_agg(game_id || '/' || mistake_id))[1:5]
    from warehouse.mistakes where phase not in ('opening', 'middlegame', 'endgame') or phase is null
  union all
  select 'moves with a negative clock', count(*), (array_agg(game_id || '#' || ply))[1:5]
    from warehouse.moves where clock_s < 0
  union all
  select 'training attempts in the future', count(*), (array_agg(attempt_id))[1:5]
    from warehouse.training_attempts where at > now() + interval '1 day'
  union all
  select 'training for an unknown course', count(*), (array_agg(distinct analytics.topic_of(kind, ref)))[1:5]
    from warehouse.training_attempts a
    where analytics.topic_of(kind, ref) is not null and analytics.topic_of(kind, ref) <> 'routine'
      and not exists (select 1 from analytics.course_topics t where t.course_id = analytics.topic_of(a.kind, a.ref))
      and analytics.topic_of(kind, ref) not like 'book-%'
  union all
  select 'openings never used', count(*), (array_agg(name))[1:5]
    from warehouse.openings o
    where not exists (select 1 from warehouse.games g where g.opening_id = o.opening_id);
$$;
revoke all on function warehouse.data_quality() from public, anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array['stats_streaks()', 'stats_opening_tree(text, integer, integer)', 'stats_head_to_head(integer)',
      'stats_rating_months()', 'stats_clock_pressure()', 'stats_weak_openings(integer)',
      'stats_training_effect(integer, integer)', 'stats_plan(integer)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

select analytics.refresh();
