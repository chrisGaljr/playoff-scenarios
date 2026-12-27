-- Test seasons for the bracket picks pages, using the finished 2025 playoffs in
-- Mongo. Not for production. Run after both migrations, in the Supabase SQL editor.
--
-- Picks are open for 14 days from when you run this. Running it again reopens them.

insert into public.seasons (id, sport, label, starts_at, ends_at, bracket_locks_at)
values
    ('nfl-2025', 'nfl', 'TEST NFL 2025',    '2025-09-01T00:00:00Z', now() + interval '60 days', now() + interval '14 days'),
    ('nba-2025', 'nba', 'TEST NBA 2025-26', '2025-10-01T00:00:00Z', now() + interval '60 days', now() + interval '14 days')
on conflict (id) do update
set ends_at = excluded.ends_at, bracket_locks_at = excluded.bracket_locks_at;

-- Lock the picks now, to see results and other players' brackets:
--   update public.seasons set bracket_locks_at = now() where id in ('nfl-2025', 'nba-2025');

-- Remove the test seasons and everything saved in them:
--   delete from public.seasons where id in ('nfl-2025', 'nba-2025');
