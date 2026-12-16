-- Starting seasons. Run after the core schema migration, in the Supabase SQL editor.
-- Safe to run again: existing rows are left alone.
--
-- The ids must match the season keys cg-api uses in Mongo, so change them here
-- if cg-api settles on a different scheme.
--
-- starts_at / ends_at are rough windows around each season. They only decide
-- which season a leaderboard shows by default; betting uses each game's own
-- start time.
--
-- bracket_locks_at stays null (no bracket game yet) until cg-api publishes the
-- bracket for that season. scoring stays empty until the formula is decided.

insert into public.seasons (id, sport, label, starts_at, ends_at)
values
    ('nba-2026', 'nba', 'NBA 2026-27',              '2026-10-01T00:00:00Z', '2027-06-30T23:59:59Z'),
    ('nfl-2026', 'nfl', 'NFL 2026',                 '2026-09-01T00:00:00Z', '2027-02-28T23:59:59Z'),
    ('ucl-2026', 'ucl', 'Champions League 2026-27', '2026-09-01T00:00:00Z', '2027-06-15T23:59:59Z'),
    ('cfb-2026', 'cfb', 'College Football 2026',    '2026-08-20T00:00:00Z', '2027-01-31T23:59:59Z')
on conflict (id) do nothing;
