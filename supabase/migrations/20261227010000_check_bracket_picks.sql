-- Checks every bracket pick in the database, however it is written: through
-- save_bracket or straight into the table. Without this, made-up slots could
-- make a bracket count as complete. Run after 20261227000000_bracket_picks.sql,
-- in the Supabase SQL editor. Safe to run again.
--
-- Winners can't be checked here: the matchups are in Mongo. The app drops
-- impossible ones when it reads a bracket (cleanPicks), and scoring must too.

begin;

create or replace function public.check_bracket_pick()
returns trigger
language plpgsql set search_path = ''
as $$
declare
    v_sport public.sport;
    v_slots text[];
begin
    select sport into v_sport from public.seasons where id = new.season_id;

    -- The same slot ids as src/lib/picks/picks.ts (a unit test compares them).
    v_slots := case v_sport
        when 'nfl' then array[
            'afc-wc-4v5', 'afc-wc-3v6', 'afc-wc-2v7', 'afc-div-0', 'afc-div-1', 'afc-conf',
            'nfc-wc-4v5', 'nfc-wc-3v6', 'nfc-wc-2v7', 'nfc-div-0', 'nfc-div-1', 'nfc-conf',
            'sb'
        ]
        when 'nba' then array[
            'west-r1-0', 'west-r1-1', 'west-r1-2', 'west-r1-3', 'west-r2-0', 'west-r2-1', 'west-cf',
            'east-r1-0', 'east-r1-1', 'east-r1-2', 'east-r1-3', 'east-r2-0', 'east-r2-1', 'east-cf',
            'finals'
        ]
        else array[]::text[]
    end;

    if new.slot_id <> all (v_slots) then
        raise exception 'unknown bracket slot % for season %', new.slot_id, new.season_id;
    end if;
    if (v_sport = 'nfl' and new.games is not null) or (v_sport = 'nba' and new.margin is not null) then
        raise exception 'wrong kind of number for a % pick', v_sport;
    end if;
    return new;
end;
$$;

revoke execute on function public.check_bracket_pick() from public, anon, authenticated;

drop trigger if exists bracket_picks_check on public.bracket_picks;
create trigger bracket_picks_check
    before insert or update of season_id, slot_id, games, margin on public.bracket_picks
    for each row execute function public.check_bracket_pick();

commit;
