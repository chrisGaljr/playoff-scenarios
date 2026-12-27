-- Bracket picks: a winning margin for NFL games, saving a whole bracket at once,
-- and which brackets others can open. Run after the core schema, in the Supabase
-- SQL editor. Safe to run again.

begin;

-- games: series length, NBA only. margin: winning margin in points, NFL only.
-- slot_id is a position in the bracket (e.g. 'west-r1-0'), see src/lib/picks/picks.ts.
alter table public.bracket_picks add column if not exists margin smallint;

alter table public.bracket_picks
    drop constraint if exists bracket_picks_games_check,
    drop constraint if exists bracket_picks_margin_check,
    drop constraint if exists bracket_picks_one_number_check;
alter table public.bracket_picks
    add constraint bracket_picks_games_check check (games between 4 and 7),
    add constraint bracket_picks_margin_check check (margin between 1 and 99),
    add constraint bracket_picks_one_number_check check (games is null or margin is null);

grant insert (margin), update (margin) on public.bracket_picks to authenticated;

-- Replaces the signed-in user's picks for a season, all or nothing. The first
-- save joins the season, which grants its bankroll. Runs with the caller's
-- rights, so the policies on bracket_picks apply. The app checks beforehand that
-- the picks fit the bracket: the matchups are in Mongo.
-- p_picks: [{"slot_id": "sb", "winner_team_id": "…", "games": null, "margin": 7}, …]
create or replace function public.save_bracket(p_season text, p_picks jsonb)
returns void
language plpgsql set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'not signed in';
    end if;
    if not public.bracket_open(p_season) then
        raise exception 'bracket is locked';
    end if;

    delete from public.bracket_picks
    where season_id = p_season
      and user_id = auth.uid()
      and slot_id not in (select x ->> 'slot_id' from jsonb_array_elements(p_picks) x);

    if jsonb_array_length(p_picks) = 0 then
        return;
    end if;

    perform public.join_season(p_season);

    insert into public.bracket_picks (season_id, user_id, slot_id, winner_team_id, games, margin)
    select p_season, auth.uid(), x.slot_id, x.winner_team_id, x.games, x.margin
    from jsonb_to_recordset(p_picks) as x (slot_id text, winner_team_id text, games smallint, margin smallint)
    on conflict (season_id, user_id, slot_id) do update
    set winner_team_id = excluded.winner_team_id,
        games          = excluded.games,
        margin         = excluded.margin;
end;
$$;

revoke execute on function public.save_bracket(text, jsonb) from public, anon;
grant execute on function public.save_bracket(text, jsonb) to authenticated;

-- Same view as before, plus bracket_public.
create or replace view public.season_standings
with (security_invoker = false)
as
select
    e.season_id,
    e.user_id,
    p.display_name,
    p.avatar_path,
    coalesce(l.cash, 0)                          as cash,
    coalesce(b.at_risk, 0)                       as at_risk,
    coalesce(l.cash, 0) + coalesce(b.at_risk, 0) as net_worth,
    coalesce(bp.points, 0)                       as bracket_points,
    coalesce(b.won, 0)                           as bets_won,
    coalesce(b.lost, 0)                          as bets_lost,
    -- Whether others can open this player's bracket: picks are locked and every
    -- game has a winner and a number. Unfinished brackets don't count.
    coalesce(
        se.bracket_locks_at <= now()
            and bp.complete = case se.sport when 'nfl' then 13 when 'nba' then 15 end,
        false
    )                                            as bracket_public
from public.season_entries e
join public.profiles p on p.id = e.user_id
join public.seasons se on se.id = e.season_id
left join lateral (
    select sum(amount) as cash
    from public.ledger
    where season_id = e.season_id and user_id = e.user_id
) l on true
left join lateral (
    select
        sum(stake) filter (where status = 'open')  as at_risk,
        count(*)   filter (where status = 'won')   as won,
        count(*)   filter (where status = 'lost')  as lost
    from public.bets
    where season_id = e.season_id and user_id = e.user_id
) b on true
left join lateral (
    select sum(points) as points,
           count(*) filter (where games is not null or margin is not null) as complete
    from public.bracket_picks
    where season_id = e.season_id and user_id = e.user_id
) bp on true;

-- Recreated so its s.* picks up the new column.
create or replace view public.league_standings
with (security_invoker = false)
as
select m.league_id, s.*
from public.league_members m
join public.leagues lg on lg.id = m.league_id
join public.season_standings s on s.user_id = m.user_id
where lg.is_public or public.is_league_member(m.league_id);

commit;
