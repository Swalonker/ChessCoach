-- Who uses e4c5.org: what people filled in about themselves (aboutyou.js), counted.
-- Paste this whole file into the Supabase SQL Editor and press Run. It is safe to run more than once.
--
--   select * from analytics.about_people;      -- every answer with the number of people and their share
--   select * from analytics.about_signups;     -- new accounts a week, and how many filled it in
--
-- Names, pictures and the few words are not in here: this is for counting. Only the SQL Editor can read
-- these views; through the site nobody sees more than his own answers (row level security on user_data).

-- The answers of one account. They come from a browser, so whatever is not a proper set of answers counts as none.
create or replace function analytics.about_answers(value jsonb) returns jsonb
  language plpgsql immutable set search_path = ''
as $$
declare
  a jsonb;
begin
  a := (value->>'v')::jsonb;
  return case when jsonb_typeof(a) = 'object' then a else '{}'::jsonb end;
exception when others then
  return '{}'::jsonb;
end $$;
revoke all on function analytics.about_answers(jsonb) from public, anon, authenticated;

create or replace view analytics.about_people as
  with answers as (
    select user_id, analytics.about_answers(value) as a from public.user_data where key = 'ls:chess-coach.about-you'
  ), asked as (
    select q.question, left(answers.a->>q.question, 20) as answer
      from answers cross join (values ('country'), ('language'), ('work'), ('goal')) q (question)
  )
  select question, answer, count(*) as people,
      round(100.0 * count(*) / sum(count(*)) over (partition by question)) as percent
    from asked where coalesce(answer, '') <> ''
    group by question, answer
    order by question, people desc, answer;

create or replace view analytics.about_signups as
  select date_trunc('week', p.created_at)::date as week, count(*) as accounts,
      count(*) filter (where analytics.about_answers(d.value)->>'first' <> '') as filled_in
    from public.profiles p
    left join public.user_data d on d.user_id = p.id and d.key = 'ls:chess-coach.about-you'
    group by 1 order by 1 desc;

revoke all on analytics.about_people, analytics.about_signups from public, anon, authenticated;
