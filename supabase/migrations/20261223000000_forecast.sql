-- e4c5.org: what learning did to your rating, and what the next course could do.
-- Run after 20261222000000_analytics.sql. Safe to run again.
--
--   public.stats_learning(horizon_days)   one JSON object for the Stats page's rating card:
--     starts    every course or practice area you trained, with the day you started and
--               your rating (average of the 10 games before) against the games in the
--               `horizon_days` after
--     corr      Pearson correlation, week by week, between training done so far and rating
--     forecast  courses you have not trained yet, each with an estimated rating gain:
--                 rating points a mistake costs you (regression of score on mistakes over
--                 your games, turned into rating with the slope of the Elo curve at 50%)
--               x mistakes a game in the part of the game the course trains
--               x the share of those mistakes your earlier training removed
--                 (from stats_training_effect, or 20% until there is enough of your own)

-- Courses added since the analytics migration.
insert into analytics.course_topics (course_id, phase, colour, families, priority) values
  ('tactics-lure', 'middlegame', null, null, 5),
  ('tactics-surprise', 'middlegame', null, null, 5)
on conflict (course_id) do nothing;

create or replace function public.stats_learning(horizon_days integer default 30) returns json
  language sql stable security definer set search_path = ''
as $$
  with me as (select (select auth.uid()) as uid),
  -- The site and speed you play most, as on the rating chart.
  main as (
    select g.site, g.speed from warehouse.games g, me
    where g.user_id = me.uid and g.my_rating is not null and g.speed <> ''
    group by g.site, g.speed order by count(*) desc limit 1
  ),
  rated as (
    select g.played_at, g.my_rating from warehouse.games g join main using (site, speed), me
    where g.user_id = me.uid and g.my_rating is not null and g.played_at is not null
  ),
  attempts as (
    select analytics.topic_of(a.kind, a.ref) as topic, a.at
    from warehouse.training_attempts a, me where a.user_id = me.uid
  ),
  topics as (
    select topic, min(at) as first_at, count(*) as n from attempts
    where topic is not null and topic <> 'routine' group by topic having count(*) >= 3
  ),
  starts as (
    select t.topic, t.first_at, t.n,
           (select round(avg(r.my_rating)) from (select my_rating from rated where played_at < t.first_at
                                                 order by played_at desc limit 10) r) as before,
           (select round(avg(my_rating)) from rated
             where played_at >= t.first_at and played_at < t.first_at + make_interval(days => horizon_days)) as after,
           (select count(*) from rated
             where played_at >= t.first_at and played_at < t.first_at + make_interval(days => horizon_days)) as games_after
    from topics t
  ),
  -- Week by week: training done so far and the average rating that week.
  weeks as (
    select w.week, w.rating,
           (select count(*) from attempts a where a.at < w.week + interval '7 days') as trained
    from (select date_trunc('week', played_at) as week, avg(my_rating) as rating from rated group by 1) w
  ),
  -- Rating points one mistake a game costs you.
  slope as (
    select count(*) as n, regr_slope(f.score, f.mistakes) as s
    from analytics.fact_games f, me where f.user_id = me.uid
  ),
  per_mistake as (
    select case when n >= 20 and s < 0 then least(60, greatest(5, -s * 695)) else 25 end as elo,
           n >= 20 and s < 0 as own
    from slope
  ),
  -- Share of mistakes your training removed so far.
  effect as (
    select avg(least(0.5, greatest(0, (e.mistakes_before - e.mistakes_after) / e.mistakes_before))) as cut, count(*) as n
    from public.stats_training_effect(horizon_days, 3) e
    where e.games_before >= 3 and e.games_after >= 3 and e.mistakes_before > 0
  ),
  cut as (select case when n > 0 then greatest(0.05, cut) else 0.2 end as cut, n > 0 as own from effect),
  -- Your recent games (the last 90 days you played, or all of them).
  recent as (
    select f.* from analytics.fact_games f, me
    where f.user_id = me.uid
      and f.played_at >= (select max(played_at) from analytics.fact_games x where x.user_id = me.uid) - interval '90 days'
  ),
  targeted as (
    select t.course_id, t.phase, t.priority,
           (select case t.phase
                     when 'opening' then sum(r.opening_mistakes) filter (where r.colour = t.colour and r.opening_family ~* t.families)
                     when 'middlegame' then sum(r.middlegame_mistakes)
                     when 'endgame' then sum(r.endgame_mistakes)
                     else sum(r.mistakes) end::numeric / nullif(count(*), 0)
            from recent r) as mpg,
           exists (select 1 from topics s where s.topic = t.course_id) as studied
    from analytics.course_topics t
  ),
  -- One course per part of the game (the first by priority), plus every opening course.
  pick as (
    select x.*, row_number() over (partition by case when phase = 'opening' then course_id else coalesce(phase, 'all') end
                                   order by priority, course_id) as k
    from targeted x where not studied and coalesce(mpg, 0) > 0
  ),
  forecast as (
    select p.course_id, p.phase, round(p.mpg, 2) as mistakes_per_game,
           round(m.elo * p.mpg * c.cut) as gain,
           round(m.elo * p.mpg * c.cut * 0.5) as low,
           round(m.elo * p.mpg * c.cut * 1.5) as high
    from pick p, per_mistake m, cut c where p.k = 1
  )
  select json_build_object(
    'site', (select site from main), 'speed', (select speed from main), 'horizon_days', horizon_days,
    'starts', (select coalesce(json_agg(json_build_object('topic', s.topic, 'first_at', s.first_at, 'attempts', s.n,
                 'before', s.before, 'after', s.after, 'games_after', s.games_after,
                 'change', s.after - s.before) order by s.first_at), '[]') from starts s),
    'corr', (select round(corr(trained, rating)::numeric, 2) from weeks having count(*) >= 4),
    'weeks', (select count(*) from weeks),
    'elo_per_mistake', (select round(elo) from per_mistake),
    'cut', (select round(100 * cut) from cut),
    'basis', (select case when m.own and c.own then 'yours' when m.own or c.own then 'partly yours' else 'typical' end
              from per_mistake m, cut c),
    'forecast', (select coalesce(json_agg(f order by f.gain desc, f.course_id), '[]')
                 from (select * from forecast where gain > 0 order by gain desc, course_id limit 4) f));
$$;

revoke all on function public.stats_learning(integer) from public, anon;
grant execute on function public.stats_learning(integer) to authenticated;
