# e4c5.org database

Postgres on Supabase. The site keeps working from the browser's own storage; a signed-in
account's saves land in `public.user_data` as JSON, and everything else here is built from that.

## Migrations (run in this order)

| File | What it adds |
|---|---|
| `migrations/20261210000000_accounts.sql` | Accounts: usernames, `user_data`, row level security, the AI coach's daily limit |
| `migrations/20261221000000_warehouse.sql` | The `warehouse` schema: `games`, `moves` (parsed from the PGN in SQL, with clocks), `mistakes`, `openings`, `training_attempts`, a trigger that keeps them in step with `user_data`, and the Stats page's `stats_*` functions |
| `migrations/20261222000000_analytics.sql` | The `analytics` schema: date dimension, `fact_games`, the `mart_daily` materialized view refreshed nightly by pg_cron, streaks (gaps and islands), opening tree (recursive CTE), head-to-head, rating by month, clock pressure, weak openings ranked by a Wilson interval, before/after training effect, the personalised plan, and `warehouse.data_quality()` |
| `migrations/20261223000000_forecast.sql` | `stats_learning`: when each course was started against the rating before and after it, the week-by-week correlation of training and rating, and a forecast of the rating each untried course could add (score-on-mistakes regression x mistakes the course trains x your own measured cut) |
| `migrations/20261224000000_sites.sql` | `stats_sites` and `stats_rating_trends`: Lichess and Chess.com side by side (games, results, score, mistakes and latest rating per site) and a rating chart for each site; every other stats function already counts both sites together |
| `migrations/20261225000000_book_edits.sql` | Edit mode for the books: who may change them (`book_editors`, filled by hand), the published changes (`book_edits`, readable by everyone) and `publish_book_edits`, the only way to write them |
| `migrations/20261226000000_phases.sql` | The app writes Opening, Middlegame and Endgame with a capital, the database counts them in small letters: a trigger stores them that way, and the rows that are there are put right |
| `migrations/20261227000000_about_people.sql` | `analytics.about_people` and `analytics.about_signups`: what people filled in about themselves, counted per country, language, work and goal, without names; only for the SQL Editor |
| `migrations/20261227100000_reserved_names.sql` | `reserved_names` with a trigger on `profiles`: usernames that sound official, and their look-alikes (`adm1n`, `Supp0rt`), cannot be taken on the site; `give_name(email, name)` in the SQL Editor gives one to an account of the owner |
| `migrations/20261228000000_game_looks.sql` | `game_looks`: what the engine saw in each game of an account (about 3 KB a game), private like `user_data`, so a second device opens a review at once and does not analyse the game again |

Every file is safe to run more than once. To apply one by hand: Supabase dashboard,
SQL Editor, New query, paste the file, Run.

## Tests

`tests/run.sql` checks the parsing, the trigger, privacy (API users cannot read the
warehouse; each person only sees their own rows) and every analytics function against
the rows in `tests/fixtures.sql`. GitHub Actions (`.github/workflows/sql-tests.yml`)
runs the migrations twice on a fresh Postgres 16, then the tests, on every change here.

Locally, on any Postgres 16:

```sh
psql -f supabase/tests/auth_stub.sql
for f in supabase/migrations/*.sql; do psql -f "$f"; done
psql -f supabase/tests/fixtures.sql
psql -f supabase/tests/run.sql
```

## Checking the data

```sql
select * from warehouse.data_quality();   -- every check should show 0 failing rows
select analytics.refresh();               -- rebuild mart_daily now instead of at 03:15 UTC
```

## Emails (confirming an account)

The site works with "Confirm email" (Authentication, Sign In / Providers, Email) on or off. With it on:

- Set up custom SMTP first (Authentication, Emails, SMTP Settings). Supabase's own mailer only writes to the
  project's team, so nobody else could finish signing up.
- Authentication, URL Configuration: the Site URL is `https://e4c5.org`, or the link leads somewhere else.

## Logging in with Google and other services

The buttons ask Supabase which services are on (`/auth/v1/settings`), so one that is switched on appears on the site by
itself: Google, Apple, Discord, Twitch, LinkedIn (OIDC), Facebook (`connected.js`). In the dashboard, under Authentication:

- URL Configuration: add `https://e4c5.org/**` to the Redirect URLs, or people come back on the home page.
- Sign In / Providers: "Allow manual linking" on, for "Connected accounts" on the account page.
- Sign In / Providers, the service: paste its Client ID and secret. The service itself needs the callback address
  `https://<project>.supabase.co/auth/v1/callback`.

Google, Facebook and LinkedIn ask for a privacy policy: `https://e4c5.org/privacy`.
