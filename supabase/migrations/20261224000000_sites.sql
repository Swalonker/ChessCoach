-- e4c5.org: Lichess and Chess.com side by side on the Stats page.
-- Run after 20261223000000_forecast.sql. Safe to run again.
--
-- Every other stats_* function already counts the games of all sites together.
-- These two split them by site:
--   public.stats_sites()           games, results, score, mistakes a game and the latest
--                                  rating for each site you played on, most games first
--   public.stats_rating_trends()   one rating chart per site: the speed you play most there,
--                                  game by game with a 10-game average (the same shape as
--                                  stats_rating_trend, which picks only one site)
-- Ratings stay per site: a Lichess rating and a Chess.com rating are on different scales.

create or replace function public.stats_sites() returns json
  language sql stable security definer set search_path = ''
as $$
  with g as (select * from warehouse.games where user_id = (select auth.uid())),
  per_game as (
    select g.site, g.game_id, count(m.mistake_id) as n
    from g left join warehouse.mistakes m on m.user_id = g.user_id and m.game_id = g.game_id
    group by g.site, g.game_id
  ),
  -- The speed you play most on each site, and your latest rating at it.
  main as (
    select distinct on (site) site, speed
    from g where my_rating is not null and speed <> ''
    group by site, speed order by site, count(*) desc, max(played_at) desc nulls last, speed
  ),
  latest as (
    select distinct on (g.site) g.site, g.my_rating
    from g join main using (site, speed)
    where g.my_rating is not null
    order by g.site, g.played_at desc nulls last
  ),
  s as (
    select g.site, count(*) as games,
           count(*) filter (where result = 'Win') as wins,
           count(*) filter (where result = 'Draw') as draws,
           count(*) filter (where result = 'Loss') as losses,
           round(100 * avg(score)) as score,
           (select round(avg(p.n), 1) from per_game p where p.site = g.site) as mistakes_per_game,
           min(played_at) as first, max(played_at) as last,
           (select speed from main where main.site = g.site) as speed,
           (select my_rating from latest where latest.site = g.site) as rating
    from g group by g.site
  )
  select coalesce(json_agg(s order by s.games desc, s.site), '[]') from s;
$$;

create or replace function public.stats_rating_trends() returns json
  language sql stable security definer set search_path = ''
as $$
  with rated as (
    select * from warehouse.games
    where user_id = (select auth.uid()) and my_rating is not null and played_at is not null and speed <> ''
  ),
  main as (
    select distinct on (site) site, speed, count(*) as games
    from rated group by site, speed order by site, count(*) desc, max(played_at) desc, speed
  ),
  g as (
    select r.site, r.played_at, r.my_rating, r.result,
           round(avg(r.my_rating) over (partition by r.site order by r.played_at
                                        rows between 9 preceding and current row)) as avg10,
           r.my_rating - lag(r.my_rating) over (partition by r.site order by r.played_at) as change
    from rated r join main using (site, speed)
  )
  select coalesce(json_agg(json_build_object(
      'site', m.site, 'speed', m.speed, 'games', m.games,
      'points', (select json_agg(json_build_object('played_at', g.played_at, 'my_rating', g.my_rating,
                   'result', g.result, 'avg10', g.avg10, 'change', g.change) order by g.played_at)
                 from g where g.site = m.site))
    order by m.games desc, m.site), '[]')
  from main m;
$$;

do $$
declare f text;
begin
  foreach f in array array['stats_sites()', 'stats_rating_trends()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
