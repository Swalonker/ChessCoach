-- SQL tests for the warehouse and the analytics layer. Run after the migrations and
-- fixtures.sql (see .github/workflows/sql-tests.yml). Any failed check stops the run
-- with "FAILED: <what> ...". Every expected value follows from the rows in fixtures.sql.
\set ON_ERROR_STOP on

create schema if not exists test;
create or replace function test.eq(what text, got anyelement, want anyelement) returns void
  language plpgsql as $$
begin
  if got is distinct from want then
    raise exception 'FAILED: % (got %, expected %)', what, got, want;
  end if;
  raise notice 'ok: %', what;
end $$;
-- Runs `sql` as `who` (a user id, or null for a visitor) and returns the first column of the first row.
create or replace function test.as_user(who uuid, sql text) returns text
  language plpgsql as $$
declare out text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(who::text, ''), true);
  execute sql into out;
  perform set_config('request.jwt.claim.sub', '', true);
  return out;
end $$;

\set A '''aaaaaaaa-0000-0000-0000-00000000000a'''
\set B '''bbbbbbbb-0000-0000-0000-00000000000b'''

-- ------------------------------------------------------------------ PGN parsing
select test.eq('speed of 180+2', warehouse.speed_of('180+2'), 'blitz');
select test.eq('speed of 60', warehouse.speed_of('60'), 'bullet');
select test.eq('speed of 900+10', warehouse.speed_of('900+10'), 'rapid');
select test.eq('speed of 1800', warehouse.speed_of('1800'), 'classical');
select test.eq('speed of 1/86400', warehouse.speed_of('1/86400'), 'daily');
select test.eq('headers read', warehouse.pgn_headers('[White "a"]' || chr(10) || '[WhiteElo "1500"]')->>'WhiteElo', '1500');
select test.eq('moves with check and promotion',
  (select string_agg(san, ' ' order by ply) from warehouse.pgn_moves('1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5+ 4. b4 Qxb4 5. a8=Q#')),
  'e4 d5 exd5 Qxd5 Nc3 Qa5+ b4 Qxb4 a8=Q#');
select test.eq('side lines skipped', (select count(*) from warehouse.pgn_moves('1. e4 e5 (1... c5 2. Nf3 (2. c3)) 2. Nf3')), 3::bigint);
select test.eq('clock read', (select clock_s from warehouse.pgn_moves('1. e4 { [%clk 0:01:05.5] }') where ply = 1), 65.5);

-- ------------------------------------------------------------------ loading through the trigger
select test.eq('games of A', (select count(*) from warehouse.games where user_id = :A), 6::bigint);
select test.eq('games of B', (select count(*) from warehouse.games where user_id = :B), 1::bigint);
select test.eq('moves of A', (select count(*) from warehouse.moves where user_id = :A), 41::bigint);
select test.eq('g1 move 6', (select san from warehouse.moves where user_id = :A and game_id = 'g1' and ply = 6), 'Nf6');
select test.eq('g1 clock after move 6', (select clock_s from warehouse.moves where user_id = :A and game_id = 'g1' and ply = 6), 170::numeric);
select test.eq('g2 side line not stored', (select half_moves from warehouse.games where user_id = :A and game_id = 'g2'), 10);
select test.eq('g2 castles on move 5', (select san from warehouse.moves where user_id = :A and game_id = 'g2' and ply = 9), 'O-O');
select test.eq('black moves are mine in g4', (select bool_and(mine = (side = 'b')) from warehouse.moves where user_id = :A and game_id = 'g4'), true);
select test.eq('ratings from the PGN', (select my_rating || '/' || opp_rating from warehouse.games where user_id = :A and game_id = 'g4'), '1508/1490');
select test.eq('played_at in UTC', (select played_at from warehouse.games where user_id = :A and game_id = 'g4'), timestamptz '2026-12-04 23:45:00+00');
select test.eq('mistakes of A', (select count(*) from warehouse.mistakes where user_id = :A), 2::bigint);
select test.eq('training attempts of A', (select count(*) from warehouse.training_attempts where user_id = :A), 5::bigint);
select test.eq('opening family', (select family from warehouse.openings where name = 'Sicilian Defense'), 'Sicilian Defense');

-- ------------------------------------------------------------------ privacy
select test.eq('A sees 6 games', test.as_user(:A, 'select stats_summary()->>''games'''), '6');
select test.eq('B sees only 1 game', test.as_user(:B, 'select stats_summary()->>''games'''), '1');
select test.eq('nobody signed in sees nothing', test.as_user(null, 'select stats_summary()->>''games'''), '0');
do $$
begin
  set local role authenticated;
  begin
    perform count(*) from warehouse.games;
    raise exception 'FAILED: an API user could read warehouse.games directly';
  exception when insufficient_privilege then raise notice 'ok: warehouse tables closed to API users';
  end;
end $$;
do $$
begin
  set local role anon;
  begin
    perform public.stats_summary();
    raise exception 'FAILED: a visitor could call stats_summary';
  exception when insufficient_privilege then raise notice 'ok: stats functions closed to visitors';
  end;
end $$;

-- ------------------------------------------------------------------ the Stats page functions
select test.eq('score', test.as_user(:A, 'select stats_summary()->>''score'''), '75');
select test.eq('mistakes a game', test.as_user(:A, 'select stats_summary()->>''mistakes_per_game'''), '0.3');
select test.eq('Ruy Lopez as White', test.as_user(:A,
  'select o->>''games'' from json_array_elements(stats_openings(1)) o where o->>''family'' = ''Ruy Lopez'''), '2');
select test.eq('opening moves of the Ruy', test.as_user(:A,
  'select o->>''line'' from json_array_elements(stats_openings(1)) o where o->>''family'' = ''Ruy Lopez'''), 'e4 e5 Nf3 Nc6 Bb5 a6');

-- ------------------------------------------------------------------ analytics
select test.eq('calendar covers 2026', (select count(*) from analytics.dim_date where year = 2026), 365::bigint);
select test.eq('fact view row per game', (select count(*) from analytics.fact_games where user_id = :A), 6::bigint);
select analytics.refresh();
select test.eq('daily mart games', (select sum(games) from analytics.mart_daily where user_id = :A), 6::numeric);
select test.eq('daily mart attempts', (select sum(attempts) from analytics.mart_daily where user_id = :A), 5::numeric);
select test.eq('daily mart rating close', (select rating_close from analytics.mart_daily where user_id = :A and day = '2026-12-06'), 1516);

select test.eq('current streak', test.as_user(:A, 'select stats_streaks()->''current''->>''length'''), '2');
select test.eq('longest win streak', test.as_user(:A, 'select stats_streaks()->>''longest_win'''), '2');
select test.eq('longest unbeaten', test.as_user(:A, 'select stats_streaks()->>''longest_unbeaten'''), '3');
select test.eq('longest training run', test.as_user(:A, 'select stats_streaks()->>''training_days_longest'''), '3');

select test.eq('tree: 1.e4 as White', test.as_user(:A, 'select games from stats_opening_tree(''w'', 4, 1) where line = ''e4'''), '3');
select test.eq('tree: 1.e4 e5 2.Nf3', test.as_user(:A, 'select games from stats_opening_tree(''w'', 4, 1) where line = ''e4 e5 Nf3'''), '2');
select test.eq('tree: min games cuts 1.d4', test.as_user(:A, 'select count(*) from stats_opening_tree(''w'', 4, 2) where line like ''d4%'''), '0');

select test.eq('head to head with knightmare', test.as_user(:A, 'select score from stats_head_to_head(2) where opponent = ''knightmare'''), '50');
select test.eq('head to head with rook_lover', test.as_user(:A, 'select wins from stats_head_to_head(2) where opponent = ''rook_lover'''), '2');

select test.eq('weakest opening', test.as_user(:A, 'select family from stats_weak_openings(1) where rank = 1'), 'Queen''s Gambit Declined');
select test.eq('course for the weakest opening', test.as_user(:A, 'select course_id from stats_weak_openings(1) where rank = 1'), 'rep-d4');
select test.eq('Ruy course counted as studied', test.as_user(:A, 'select studied from stats_weak_openings(1) where family = ''Ruy Lopez'''), 'true');

select test.eq('Ruy course attempts (lines + quiz)', test.as_user(:A, 'select attempts from stats_training_effect(30, 1) where topic = ''rep-ruy'''), '3');
select test.eq('endgames: games before', test.as_user(:A, 'select games_before from stats_training_effect(30, 1) where topic = ''endgames'''), '4');
select test.eq('endgames: verdict', test.as_user(:A, 'select verdict from stats_training_effect(30, 1) where topic = ''endgames'''), 'no change');

select test.eq('plan starts with the clock', test.as_user(:A, 'select step from stats_plan(7) where day = 1 order by weight desc limit 1'), 'clock');
select test.eq('plan size', test.as_user(:A, 'select count(*) from stats_plan(7)'), '4');
select test.eq('plan never repeats a step on one day', test.as_user(:A,
  'select count(*) from (select day, step from stats_plan(7) group by 1, 2 having count(*) > 1) d'), '0');

select test.eq('clean data passes every check', (select sum(failing) from warehouse.data_quality()), 0::numeric);

-- ------------------------------------------------------------------ changes after loading (undone at the end)
begin;
update public.user_data set value = jsonb_set(value, '{mistakes}', '[]')
  where user_id = :A and key = 'game:g3';
select test.eq('saving a game again replaces its mistakes', (select count(*) from warehouse.mistakes where user_id = :A and game_id = 'g3'), 0::bigint);
delete from public.user_data where user_id = :A and key = 'game:g6';
select test.eq('deleting a game removes it', (select count(*) from warehouse.games where user_id = :A), 5::bigint);
select test.eq('and its moves', (select count(*) from warehouse.moves where user_id = :A and game_id = 'g6'), 0::bigint);
insert into public.user_data (user_id, key, value) values (:A, 'game:broken', '{"id": "broken", "result": "Win", "mistakes": "oops"}');
insert into public.user_data (user_id, key, value) values (:A, 'ls:chess-coach.log-2026-11', '{"v": "not json"}');
select test.eq('broken rows still save', (select count(*) from public.user_data where user_id = :A and key in ('game:broken', 'ls:chess-coach.log-2026-11')), 2::bigint);
update public.user_data set value = jsonb_set(value, '{pgn}', to_jsonb(replace(value->>'pgn', '2026.12.05', '2031.12.05')))
  where user_id = :A and key = 'game:g5';
select test.eq('a game dated in the future is reported',
  (select failing from warehouse.data_quality() where check_name = 'games dated in the future'), 1::bigint);
rollback;

-- What learning did to the rating, and the forecast.
select test.eq('learning: start of the Ruy course',
  test.as_user(:A, $q$select (stats_learning(30)->'starts'->0->>'topic') || ' ' || (stats_learning(30)->'starts'->0->>'change')$q$), 'rep-ruy 11');
select test.eq('learning: forecast skips courses already trained',
  test.as_user(:A, $q$select count(*) from json_array_elements(stats_learning(30)->'forecast') f where f->>'course_id' = 'rep-ruy'$q$), '0');
select test.eq('learning: forecast has a course',
  test.as_user(:A, $q$select (json_array_length(stats_learning(30)->'forecast') > 0)::text$q$), 'true');
select test.eq('learning: typical numbers with few games', test.as_user(:A, $q$select stats_learning(30)->>'basis'$q$), 'typical');
select test.eq('learning: another account sees none of it',
  test.as_user(:B, $q$select json_array_length(stats_learning(30)->'starts')::text$q$), '0');

-- Book chapter puzzles and questions logged from the reader feed the plan.
begin;
insert into public.user_data (user_id, key, value, t) values (:A, 'ls:chess-coach.log-2026-10',
  $j${"v": "[{\"id\": \"b1\", \"t\": 1792000000000, \"k\": \"book\", \"r\": \"book-nimzowitsch/p1\", \"ok\": false, \"n\": 3}, {\"id\": \"b2\", \"t\": 1792000060000, \"k\": \"book\", \"r\": \"book-nimzowitsch/p1.idea\", \"ok\": false}, {\"id\": \"b3\", \"t\": 1792000120000, \"k\": \"book\", \"r\": \"book-nimzowitsch/p2\", \"ok\": true, \"n\": 1}]"}$j$::jsonb, 1);
select test.eq('book attempts are loaded', (select count(*) from warehouse.training_attempts where user_id = :A and kind = 'book'), 3::bigint);
select test.eq('a book attempt counts for its book', analytics.topic_of('book', 'book-nimzowitsch/p1.idea'), 'book-nimzowitsch');
select test.eq('plan sends you back to the book',
  test.as_user(:A, $q$select course_id from stats_plan(7) where step = 'book' limit 1$q$), 'book-nimzowitsch');
select test.eq('book attempts are not unknown courses',
  (select failing from warehouse.data_quality() where check_name = 'training for an unknown course'), 0::bigint);
rollback;

-- Lichess and Chess.com side by side: each site gets its own row and its own rating chart.
select test.eq('sites: only Lichess so far',
  test.as_user(:A, $q$select string_agg(x->>'site' || ' ' || (x->>'games'), ', ') from json_array_elements(stats_sites()) x$q$), 'lichess 6');
select test.eq('sites: latest Lichess rating',
  test.as_user(:A, $q$select stats_sites()->0->>'rating'$q$), '1516');
select test.eq('trends: one Lichess chart of 6 games',
  test.as_user(:A, $q$select string_agg((x->>'site') || ' ' || (x->>'speed') || ' ' || json_array_length(x->'points'), ', ') from json_array_elements(stats_rating_trends()) x$q$), 'lichess blitz 6');
begin;
insert into public.user_data (user_id, key, value, t)
select :A, 'game:c' || i, jsonb_build_object('id', 'c' || i, 'colour', 'White', 'result', case when i % 3 = 0 then 'Loss' else 'Win' end,
  'opponent', 'pawnstar', 'opening', 'Italian Game', 'time_control', '600', 'mistakes', '[]'::jsonb,
  'pgn', format(E'[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "2026.12.%s"]\n[UTCDate "2026.12.%s"]\n[UTCTime "18:00:00"]\n[White "seb_cc"]\n[Black "pawnstar"]\n[Result "%s"]\n[WhiteElo "%s"]\n[BlackElo "1100"]\n[TimeControl "600"]\n[ECO "C50"]\n[Opening "Italian Game"]\n\n1. e4 e5 2. Bc4 Nc6 %s',
    lpad((10 + i)::text, 2, '0'), lpad((10 + i)::text, 2, '0'), case when i % 3 = 0 then '0-1' else '1-0' end, 1100 + 8 * i,
    case when i % 3 = 0 then '0-1' else '1-0' end)), 1
from generate_series(1, 9) i;
select test.eq('sites: Chess.com first with more games',
  test.as_user(:A, $q$select string_agg(x->>'site' || ' ' || (x->>'games') || ' ' || (x->>'score'), ', ') from json_array_elements(stats_sites()) x$q$), 'chess.com 9 67, lichess 6 75');
select test.eq('sites: Chess.com rapid rating',
  test.as_user(:A, $q$select (stats_sites()->0->>'speed') || ' ' || (stats_sites()->0->>'rating')$q$), 'rapid 1172');
select test.eq('summary counts both sites', test.as_user(:A, $q$select stats_summary()->>'games'$q$), '15');
select test.eq('trends: a chart per site',
  test.as_user(:A, $q$select string_agg((x->>'site') || ' ' || (x->>'speed') || ' ' || json_array_length(x->'points'), ', ') from json_array_elements(stats_rating_trends()) x$q$), 'chess.com rapid 9, lichess blitz 6');
select test.eq('trends: averages stay within a site',
  test.as_user(:A, $q$select x->'points'->0->>'avg10' from json_array_elements(stats_rating_trends()) x where x->>'site' = 'lichess'$q$), '1500');
rollback;
select test.eq('sites: another account sees only its own',
  test.as_user(:B, $q$select json_array_length(stats_sites())::text$q$), '1');
select test.eq('sites: a visitor sees nothing',
  test.as_user(null, $q$select json_array_length(stats_sites())::text$q$), '0');

-- ------------------------------------------------------------------ edit mode of the books
begin;
insert into public.book_editors values (:A);
grant usage on schema test to anon, authenticated;
select test.eq('an editor may edit', test.as_user(:A, 'select book_editor()::text'), 'true');
select test.eq('others may not', test.as_user(:B, 'select book_editor()::text'), 'false');
select test.eq('changes are published', test.as_user(:A, $q$select publish_book_edits('book-plan', '{"p-1": {"was": "a", "text": "b"}, "p-2": {"was": "c"}}')::text$q$), '2');
select test.eq('and changed again', test.as_user(:A, $q$select publish_book_edits('book-plan', '{"p-1": {"was": "a", "text": "d"}}')::text$q$), '1');
select test.eq('the last words count', (select value->>'text' from public.book_edits where key = 'p-1'), 'd');
do $$ begin
  perform test.as_user('bbbbbbbb-0000-0000-0000-00000000000b', $q$select publish_book_edits('book-plan', '{"p-1": {}}')::text$q$);
  raise exception 'FAILED: someone else changed a book';
exception when insufficient_privilege then raise notice 'ok: nobody else changes a book'; end $$;
set local role anon;
select test.eq('visitors read the changes', (select count(*) from public.book_edits), 2::bigint);
do $$ begin
  insert into public.book_edits values ('book-plan', 'x', '{}');
  raise exception 'FAILED: a visitor wrote to a book';
exception when insufficient_privilege then raise notice 'ok: visitors cannot write'; end $$;
do $$ begin
  perform 1 from public.book_editors;
  raise exception 'FAILED: a visitor saw who the editors are';
exception when insufficient_privilege then raise notice 'ok: the editors are not public'; end $$;
rollback;

-- ------------------------------------------------------------------ who uses the site
begin;
insert into public.user_data (user_id, key, value, t) values
  (:A, 'ls:chess-coach.about-you', jsonb_build_object('v', '{"first": "Ann", "country": "NL", "language": "nl", "work": "study", "goal": "better"}'), 1),
  (:B, 'ls:chess-coach.about-you', jsonb_build_object('v', '{"first": "Bob", "country": "NL", "language": "en"}'), 1);
insert into public.profiles (id, username, created_at) values (:A, 'ann', '2026-12-26'), (:B, 'bob', '2026-12-26')
  on conflict (id) do update set created_at = excluded.created_at;
select test.eq('people per answer', (select string_agg(question || ' ' || answer || ' ' || people || ' ' || percent, ', ' order by question, answer) from analytics.about_people),
  'country NL 2 100, goal better 1 100, language en 1 50, language nl 1 50, work study 1 100');
select test.eq('new accounts that filled it in', (select accounts || ' ' || filled_in from analytics.about_signups limit 1), '2 2');
update public.user_data set value = '{"v": "{broken"}' where user_id = :B and key = 'ls:chess-coach.about-you';
select test.eq('broken answers count as none', (select people from analytics.about_people where question = 'country'), 1::bigint);
set local role authenticated;
do $$ begin
  perform 1 from analytics.about_people;
  raise exception 'FAILED: a visitor counted the people';
exception when insufficient_privilege then raise notice 'ok: the counts are not public'; end $$;
rollback;

-- ------------------------------------------------------------------ usernames nobody can take
select test.eq('reserved: ' || n, public.name_reserved(n)::text, 'true') from unnest(array['admin', 'Admin', 'ADM1N', 'adm1n_', 'a-d-m-i-n', 'admin2', 'site_admin',
  'siteadmin', 'support', 'Supp0rt', 'support_team', 'john-support', 'no-reply', 'e4c5', 'E4C5_official', 'the_e4c5', 'moderator1', 'official_joe', 'founder',
  'chess_com', 'MagnusCarlsen', 'Magnus_Carlsen1', 'magnus-carlsen', 'Seb4stian', 'walonker', 'l1chess', 'user', 'nul1', 'maximevachierlagrave']) n;
select test.eq('free: ' || n, public.name_reserved(n)::text, 'false') from unnest(array['badminton_fan', 'sebastian92', 'SicilianSeb', 'modern_defence', 'stafford',
  'rook_lover', 'supporter', 'magnus', 'KnightOwl', 'coachella', 'ann', '12345', 'team_red', 'e4e5', 'anand', 'c4c5']) n;
begin;
insert into auth.users values ('cccccccc-0000-0000-0000-00000000000c', 'c@test.local');
insert into public.profiles (id, username) values (:A, 'admin') on conflict (id) do update set username = 'admin';
grant usage on schema test to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-00000000000a', true);
update public.profiles set username = 'Admin' where id = :A;
select test.eq('who has such a name keeps it', (select username from public.profiles where id = :A), 'Admin');
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-00000000000c', true);
do $$ begin
  insert into public.profiles (id, username) values ('cccccccc-0000-0000-0000-00000000000c', 'Supp0rt');
  raise exception 'FAILED: someone took a reserved name';
exception when check_violation then raise notice 'ok: a new account cannot take a reserved name'; end $$;
insert into public.profiles (id, username) values ('cccccccc-0000-0000-0000-00000000000c', 'casual_player');
do $$ begin
  update public.profiles set username = 'e4c5team' where id = 'cccccccc-0000-0000-0000-00000000000c';
  raise exception 'FAILED: someone changed to a reserved name';
exception when check_violation then raise notice 'ok: nor change to one'; end $$;
do $$ begin
  perform public.give_name('c@test.local', 'support');
  raise exception 'FAILED: someone gave himself a name';
exception when insufficient_privilege then raise notice 'ok: only the SQL Editor gives one away'; end $$;
reset role;
select test.eq('the SQL Editor gives one', public.give_name('C@test.local', 'support'), 'C@test.local is support now');
select test.eq('and it is there', (select username from public.profiles where id = 'cccccccc-0000-0000-0000-00000000000c'), 'support');
rollback;

select 'all SQL tests passed' as result;
