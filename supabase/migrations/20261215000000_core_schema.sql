-- =============================================================================
-- Tippelde core schema (draft)
--
-- Split of responsibilities
--   MongoDB (read-only)  teams, seasons' sports data, bracket slots, games,
--                        scores, odds. Referenced here by text ids.
--   Supabase (this file) everything a user creates: profiles, season entries,
--                        bets, the money ledger, bracket picks, leagues.
--
-- Changes from the Firebase model
--   * The "account" god-document is split into tables. Balances, points,
--     league lists and counters are no longer stored; they are derived.
--   * Money is a ledger: every grant, stake, payout and refund is a row and a
--     balance is SUM(amount). Net-worth history falls out of the same rows.
--   * Bankroll resets every season: joining a season grants its bankroll.
--   * Placing and settling bets only happens inside SECURITY DEFINER functions
--     callable by the server (service_role), never by the browser.
--   * The unplaced bet slip lives in the browser; only placed bets are stored.
--   * Leagues are joined with an invite code. The global leaderboard is a
--     view over all season entries, so there is no "default league".
--   * Bracket picks are rows. Points are written by the server when a slot is
--     decided (the formula lives in app code, parameters in seasons.scoring).
--   * Application logs are not stored in the database.
-- =============================================================================

create type public.sport as enum ('nba', 'nfl', 'ucl', 'cfb');
create type public.bet_market as enum ('moneyline', 'spread');
create type public.bet_status as enum ('open', 'won', 'lost', 'push', 'void');
create type public.ledger_kind as enum ('grant', 'stake', 'payout', 'refund', 'adjustment');

-- -----------------------------------------------------------------------------
-- Profiles and admins
-- -----------------------------------------------------------------------------

create table public.profiles (
    id           uuid primary key references auth.users (id) on delete cascade,
    display_name text not null check (char_length(display_name) between 1 and 40),
    avatar_path  text,  -- object path in the "avatars" storage bucket
    created_at   timestamptz not null default now()
);

-- Kept out of profiles so no policy or column grant can ever let a user
-- promote themselves. Managed with the service role only.
create table public.admins (
    user_id uuid primary key references public.profiles (id) on delete cascade
);

create function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
    select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Create a profile for every new auth user (Google or email sign-up).
create function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
    insert into public.profiles (id, display_name)
    values (
        new.id,
        left(coalesce(
            nullif(new.raw_user_meta_data ->> 'full_name', ''),
            nullif(new.raw_user_meta_data ->> 'name', ''),
            nullif(split_part(new.email, '@', 1), ''),
            'Player'
        ), 40)
    );
    return new;
end;
$$;

create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Seasons: one per sport and year. The bankroll, stake limits, bracket lock
-- and scoring parameters are set here.
-- -----------------------------------------------------------------------------

create table public.seasons (
    id                text primary key,  -- same key as in Mongo, e.g. 'nba-2026'
    sport             public.sport not null,
    label             text not null,     -- e.g. 'NBA 2026-27'
    starts_at         timestamptz not null,
    ends_at           timestamptz not null,
    starting_bankroll bigint not null default 500000 check (starting_bankroll > 0),
    min_stake         bigint not null default 20,
    max_stake         bigint not null default 100000,
    bracket_locks_at  timestamptz,       -- null: this season has no bracket game
    -- Parameters for the bracket scoring formula in app code. Placeholder shape:
    -- {"round_points": [500, 1000, 2000, 4000], "exact_games_bonus": 250}
    scoring           jsonb not null default '{}',
    check (ends_at > starts_at),
    check (min_stake > 0 and max_stake >= min_stake)
);

-- A user takes part in a season once they join it; joining grants the bankroll.
create table public.season_entries (
    season_id text not null references public.seasons (id) on delete cascade,
    user_id   uuid not null references public.profiles (id) on delete cascade,
    joined_at timestamptz not null default now(),
    primary key (season_id, user_id)
);

create index season_entries_user_idx on public.season_entries (user_id);

-- -----------------------------------------------------------------------------
-- Bets and the money ledger
-- -----------------------------------------------------------------------------

create table public.bets (
    id             uuid primary key default gen_random_uuid(),
    season_id      text not null,
    user_id        uuid not null,
    game_id        text not null,           -- Mongo game id
    team_id        text not null,           -- Mongo team id of the pick
    market         public.bet_market not null,
    line           numeric(5, 1),           -- spread line, spread bets only
    odds           integer not null check (odds <= -100 or odds >= 100),  -- American
    stake          bigint not null check (stake > 0),
    status         public.bet_status not null default 'open',
    payout         bigint check (payout >= 0),  -- total returned incl. stake
    game_starts_at timestamptz not null,
    placed_at      timestamptz not null default now(),
    settled_at     timestamptz,
    foreign key (season_id, user_id)
        references public.season_entries (season_id, user_id) on delete cascade,
    check ((market = 'spread') = (line is not null)),
    check ((status = 'open') = (payout is null)),
    check ((status = 'open') = (settled_at is null)),
    check (placed_at < game_starts_at)
);

create index bets_open_game_idx on public.bets (game_id) where status = 'open';
create index bets_user_idx on public.bets (season_id, user_id, placed_at desc);

create table public.ledger (
    id         bigint generated always as identity primary key,
    season_id  text not null,
    user_id    uuid not null,
    kind       public.ledger_kind not null,
    amount     bigint not null check (amount <> 0),  -- signed: + credit, - debit
    bet_id     uuid references public.bets (id) on delete cascade,
    created_at timestamptz not null default now(),
    foreign key (season_id, user_id)
        references public.season_entries (season_id, user_id) on delete cascade,
    check ((kind in ('stake', 'payout', 'refund')) = (bet_id is not null)),
    check ((kind = 'stake') = (amount < 0) or kind = 'adjustment')
);

create index ledger_user_idx on public.ledger (season_id, user_id, created_at);
-- A bet can be staked and paid out at most once, so settlement is idempotent.
create unique index ledger_bet_kind_idx on public.ledger (bet_id, kind) where bet_id is not null;

-- Join a season (the signed-in user) and receive its bankroll.
create function public.join_season(p_season text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
    v_uid uuid := auth.uid();
    v_bankroll bigint;
begin
    if v_uid is null then
        raise exception 'not signed in';
    end if;

    select starting_bankroll into v_bankroll
    from public.seasons
    where id = p_season and now() < ends_at;
    if not found then
        raise exception 'season % is not open', p_season;
    end if;

    insert into public.season_entries (season_id, user_id)
    values (p_season, v_uid)
    on conflict do nothing;

    if found then
        insert into public.ledger (season_id, user_id, kind, amount)
        values (p_season, v_uid, 'grant', v_bankroll);
    end if;
end;
$$;

-- Profit for an American-odds bet, rounded down like the old app.
create function public.american_profit(p_odds integer, p_stake bigint)
returns bigint
language sql immutable
as $$
    select case
        when p_odds < 0 then floor(p_stake * 100.0 / abs(p_odds))::bigint
        else floor(p_stake * p_odds / 100.0)::bigint
    end;
$$;

-- Place a whole bet slip at once (all or nothing). Called by the server after
-- it has checked the odds, line and kick-off time against Mongo.
--
-- p_bets: [{"game_id", "team_id", "market", "line", "odds", "stake", "game_starts_at"}]
create function public.place_bets(p_user uuid, p_season text, p_bets jsonb)
returns setof uuid
language plpgsql security definer set search_path = ''
as $$
declare
    v_season public.seasons;
    v_balance bigint;
    v_total bigint := 0;
    v_bet jsonb;
    v_id uuid;
begin
    select * into v_season from public.seasons where id = p_season;
    if not found then
        raise exception 'unknown season %', p_season;
    end if;

    if jsonb_typeof(p_bets) <> 'array' or jsonb_array_length(p_bets) = 0 then
        raise exception 'empty bet slip';
    end if;

    -- Lock the entry row so two slips from the same user cannot both spend
    -- the same balance.
    perform 1 from public.season_entries
    where season_id = p_season and user_id = p_user
    for update;
    if not found then
        raise exception 'user has not joined season %', p_season;
    end if;

    for v_bet in select * from jsonb_array_elements(p_bets) loop
        if (v_bet ->> 'stake')::bigint not between v_season.min_stake and v_season.max_stake then
            raise exception 'stake must be between % and %', v_season.min_stake, v_season.max_stake;
        end if;
        if (v_bet ->> 'game_starts_at')::timestamptz <= now() then
            raise exception 'game % has already started', v_bet ->> 'game_id';
        end if;
        v_total := v_total + (v_bet ->> 'stake')::bigint;
    end loop;

    select coalesce(sum(amount), 0) into v_balance
    from public.ledger
    where season_id = p_season and user_id = p_user;

    if v_balance < v_total then
        raise exception 'insufficient funds: balance %, slip %', v_balance, v_total;
    end if;

    for v_bet in select * from jsonb_array_elements(p_bets) loop
        insert into public.bets (
            season_id, user_id, game_id, team_id, market, line, odds, stake, game_starts_at
        ) values (
            p_season,
            p_user,
            v_bet ->> 'game_id',
            v_bet ->> 'team_id',
            (v_bet ->> 'market')::public.bet_market,
            (v_bet ->> 'line')::numeric,
            (v_bet ->> 'odds')::integer,
            (v_bet ->> 'stake')::bigint,
            (v_bet ->> 'game_starts_at')::timestamptz
        )
        returning id into v_id;

        insert into public.ledger (season_id, user_id, kind, amount, bet_id)
        values (p_season, p_user, 'stake', -(v_bet ->> 'stake')::bigint, v_id);

        return next v_id;
    end loop;
end;
$$;

-- Settle every open bet on a finished game from its final score. Safe to run
-- again: settled bets are skipped and the ledger index rejects double payouts.
-- A tie against the spread (or a tied moneyline game) is a push: the stake is
-- refunded.
create function public.settle_game(
    p_game text,
    p_home_team text, p_home_score integer,
    p_away_team text, p_away_score integer
)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
    v_bet public.bets;
    v_margin numeric;
    v_status public.bet_status;
    v_payout bigint;
    v_count integer := 0;
begin
    for v_bet in
        select * from public.bets
        where game_id = p_game and status = 'open'
        for update
    loop
        if v_bet.team_id = p_home_team then
            v_margin := p_home_score - p_away_score;
        elsif v_bet.team_id = p_away_team then
            v_margin := p_away_score - p_home_score;
        else
            raise exception 'bet % picks team % which is not in game %',
                v_bet.id, v_bet.team_id, p_game;
        end if;

        if v_bet.market = 'spread' then
            v_margin := v_margin + v_bet.line;
        end if;

        if v_margin > 0 then
            v_status := 'won';
            v_payout := v_bet.stake + public.american_profit(v_bet.odds, v_bet.stake);
        elsif v_margin = 0 then
            v_status := 'push';
            v_payout := v_bet.stake;
        else
            v_status := 'lost';
            v_payout := 0;
        end if;

        update public.bets
        set status = v_status, payout = v_payout, settled_at = now()
        where id = v_bet.id;

        if v_payout > 0 then
            insert into public.ledger (season_id, user_id, kind, amount, bet_id)
            values (
                v_bet.season_id, v_bet.user_id,
                case when v_status = 'push' then 'refund' else 'payout' end::public.ledger_kind,
                v_payout, v_bet.id
            );
        end if;

        v_count := v_count + 1;
    end loop;

    return v_count;
end;
$$;

-- Cancelled or postponed game: refund every open bet on it.
create function public.void_game(p_game text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
    v_count integer;
begin
    with voided as (
        update public.bets
        set status = 'void', payout = stake, settled_at = now()
        where game_id = p_game and status = 'open'
        returning id, season_id, user_id, stake
    )
    insert into public.ledger (season_id, user_id, kind, amount, bet_id)
    select season_id, user_id, 'refund', stake, id from voided;

    get diagnostics v_count = row_count;
    return v_count;
end;
$$;

-- -----------------------------------------------------------------------------
-- Bracket picks
-- -----------------------------------------------------------------------------

create table public.bracket_picks (
    season_id      text not null,
    user_id        uuid not null,
    slot_id        text not null,        -- Mongo bracket slot id (e.g. 'west-r1-1v8')
    winner_team_id text not null,        -- Mongo team id
    games          smallint check (games between 1 and 7),  -- series length, NBA only
    points         integer check (points >= 0),             -- null until the slot is decided
    scored_at      timestamptz,
    updated_at     timestamptz not null default now(),
    primary key (season_id, user_id, slot_id),
    foreign key (season_id, user_id)
        references public.season_entries (season_id, user_id) on delete cascade,
    check ((points is null) = (scored_at is null))
);

create function public.bracket_open(p_season text)
returns boolean
language sql stable security definer set search_path = ''
as $$
    select coalesce(
        (select now() < bracket_locks_at from public.seasons where id = p_season),
        false
    );
$$;

create function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

create trigger bracket_picks_touch
    before update on public.bracket_picks
    for each row execute function public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Leagues
-- -----------------------------------------------------------------------------

create table public.leagues (
    id          uuid primary key default gen_random_uuid(),
    name        text not null check (char_length(name) between 3 and 40),
    description text not null default '' check (char_length(description) <= 280),
    owner_id    uuid not null references public.profiles (id) on delete cascade,
    is_public   boolean not null default false,  -- listed and joinable without a code
    invite_code text not null unique
        default left(replace(gen_random_uuid()::text, '-', ''), 12),
    created_at  timestamptz not null default now()
);

create index leagues_owner_idx on public.leagues (owner_id);

create table public.league_members (
    league_id uuid not null references public.leagues (id) on delete cascade,
    user_id   uuid not null references public.profiles (id) on delete cascade,
    joined_at timestamptz not null default now(),
    primary key (league_id, user_id)
);

create index league_members_user_idx on public.league_members (user_id);

-- Limits that used to live in the Firestore config document.
create function public.enforce_league_owner_limit()
returns trigger
language plpgsql
as $$
begin
    if (select count(*) from public.leagues where owner_id = new.owner_id) >= 5 then
        raise exception 'you can own at most 5 leagues';
    end if;
    return new;
end;
$$;

create trigger leagues_owner_limit
    before insert on public.leagues
    for each row execute function public.enforce_league_owner_limit();

-- The owner is always a member.
create function public.add_league_owner()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
    insert into public.league_members (league_id, user_id) values (new.id, new.owner_id);
    return new;
end;
$$;

create trigger leagues_add_owner
    after insert on public.leagues
    for each row execute function public.add_league_owner();

create function public.is_league_member(p_league uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
    select exists (
        select 1 from public.league_members
        where league_id = p_league and user_id = auth.uid()
    );
$$;

-- Join with an invite code, or by id when the league is public.
create function public.join_league(p_code text default null, p_league uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
    v_uid uuid := auth.uid();
    v_league uuid;
begin
    if v_uid is null then
        raise exception 'not signed in';
    end if;

    if p_code is not null then
        select id into v_league from public.leagues where invite_code = p_code;
    else
        select id into v_league from public.leagues where id = p_league and is_public;
    end if;

    if v_league is null then
        raise exception 'league not found';
    end if;

    -- Serialize joins per league so the member limit holds.
    perform 1 from public.leagues where id = v_league for update;

    if (select count(*) from public.league_members where league_id = v_league) >= 50 then
        raise exception 'this league is full';
    end if;

    insert into public.league_members (league_id, user_id)
    values (v_league, v_uid)
    on conflict do nothing;

    return v_league;
end;
$$;

-- Owner can issue a new code, which invalidates the old link.
create function public.rotate_invite_code(p_league uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
    v_code text;
begin
    update public.leagues
    set invite_code = left(replace(gen_random_uuid()::text, '-', ''), 12)
    where id = p_league and owner_id = auth.uid()
    returning invite_code into v_code;

    if v_code is null then
        raise exception 'only the owner can change the invite code';
    end if;
    return v_code;
end;
$$;

-- -----------------------------------------------------------------------------
-- Leaderboards
-- -----------------------------------------------------------------------------

-- One row per player per season. Runs with the view owner's rights so it can
-- aggregate everyone's bets and picks while exposing only these totals.
create view public.season_standings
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
    coalesce(b.lost, 0)                          as bets_lost
from public.season_entries e
join public.profiles p on p.id = e.user_id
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
    select sum(points) as points
    from public.bracket_picks
    where season_id = e.season_id and user_id = e.user_id
) bp on true;

-- League board: season_standings for one league's members. Private leagues
-- are only visible to their members, like the leagues table itself.
create view public.league_standings
with (security_invoker = false)
as
select m.league_id, s.*
from public.league_members m
join public.leagues lg on lg.id = m.league_id
join public.season_standings s on s.user_id = m.user_id
where lg.is_public or public.is_league_member(m.league_id);

-- What an invite link shows before you join: enough to decide, nothing more.
create function public.league_by_invite(p_code text)
returns table (id uuid, name text, description text, owner_name text, member_count bigint)
language sql stable security definer set search_path = ''
as $$
    select l.id, l.name, l.description, p.display_name,
           (select count(*) from public.league_members m where m.league_id = l.id)
    from public.leagues l
    join public.profiles p on p.id = l.owner_id
    where l.invite_code = p_code;
$$;

-- -----------------------------------------------------------------------------
-- Row-level security
-- -----------------------------------------------------------------------------

alter table public.profiles       enable row level security;
alter table public.admins         enable row level security;
alter table public.seasons        enable row level security;
alter table public.season_entries enable row level security;
alter table public.bets           enable row level security;
alter table public.ledger         enable row level security;
alter table public.bracket_picks  enable row level security;
alter table public.leagues        enable row level security;
alter table public.league_members enable row level security;

-- Profiles: public names and avatars; each user edits their own.
create policy "profiles are public" on public.profiles
    for select using (true);
create policy "edit own profile" on public.profiles
    for update to authenticated
    using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_path) on public.profiles to authenticated;

-- admins: no policies, so only the service role can read or write it.

-- Seasons: public; admins manage them.
create policy "seasons are public" on public.seasons
    for select using (true);
create policy "admins manage seasons" on public.seasons
    for all to authenticated
    using (public.is_admin()) with check (public.is_admin());

-- Season entries: public (they are the leaderboard rows). Created by join_season().
create policy "entries are public" on public.season_entries
    for select using (true);

-- Bets: your own anytime; everyone's once the game has started.
create policy "read bets" on public.bets
    for select using (user_id = auth.uid() or game_starts_at <= now());

-- Ledger: your own only. Written by functions only.
create policy "read own ledger" on public.ledger
    for select to authenticated using (user_id = auth.uid());

-- Bracket picks: your own anytime; everyone's after the bracket locks.
-- You can change your own picks until the lock, but not their points.
create policy "read picks" on public.bracket_picks
    for select using (user_id = auth.uid() or not public.bracket_open(season_id));
create policy "insert own picks" on public.bracket_picks
    for insert to authenticated
    with check (user_id = auth.uid() and public.bracket_open(season_id));
create policy "update own picks" on public.bracket_picks
    for update to authenticated
    using (user_id = auth.uid() and public.bracket_open(season_id))
    with check (user_id = auth.uid() and public.bracket_open(season_id));
create policy "delete own picks" on public.bracket_picks
    for delete to authenticated
    using (user_id = auth.uid() and public.bracket_open(season_id));
revoke insert, update on public.bracket_picks from authenticated;
grant insert (season_id, user_id, slot_id, winner_team_id, games) on public.bracket_picks to authenticated;
grant update (winner_team_id, games) on public.bracket_picks to authenticated;

-- Leagues: public ones and your own are visible; the owner edits and deletes.
-- Members read the invite code through the leagues row they can see.
create policy "read leagues" on public.leagues
    for select using (is_public or owner_id = auth.uid() or public.is_league_member(id));
create policy "create league" on public.leagues
    for insert to authenticated with check (owner_id = auth.uid());
create policy "owner edits league" on public.leagues
    for update to authenticated
    using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owner deletes league" on public.leagues
    for delete to authenticated using (owner_id = auth.uid());
revoke update on public.leagues from authenticated;
grant update (name, description, is_public) on public.leagues to authenticated;

-- Members: visible to fellow members and for public leagues. You can leave;
-- the owner can remove others but cannot leave their own league.
create policy "read members" on public.league_members
    for select using (
        public.is_league_member(league_id)
        or exists (select 1 from public.leagues l where l.id = league_id and l.is_public)
    );
create policy "leave or kick" on public.league_members
    for delete to authenticated using (
        (user_id = auth.uid()
            and not exists (select 1 from public.leagues l where l.id = league_id and l.owner_id = auth.uid()))
        or (user_id <> auth.uid()
            and exists (select 1 from public.leagues l where l.id = league_id and l.owner_id = auth.uid()))
    );

-- -----------------------------------------------------------------------------
-- Function permissions
-- -----------------------------------------------------------------------------

-- Postgres lets everyone execute new functions by default; close that first.
revoke execute on all functions in schema public from public, anon, authenticated;

-- Callable from the browser as the signed-in user.
grant execute on function public.join_season(text)              to authenticated;
grant execute on function public.join_league(text, uuid)        to authenticated;
grant execute on function public.rotate_invite_code(uuid)       to authenticated;
grant execute on function public.league_by_invite(text)        to anon, authenticated;
grant execute on function public.american_profit(integer, bigint) to anon, authenticated;

-- Used inside RLS policies, so the calling role needs them.
grant execute on function public.is_admin()                to anon, authenticated;
grant execute on function public.bracket_open(text)        to anon, authenticated;
grant execute on function public.is_league_member(uuid)    to anon, authenticated;

-- Money moves only from the server.
grant execute on function public.place_bets(uuid, text, jsonb)                          to service_role;
grant execute on function public.settle_game(text, text, integer, text, integer)        to service_role;
grant execute on function public.void_game(text)                                        to service_role;

-- Leaderboards are public.
grant select on public.season_standings, public.league_standings to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Avatar storage: public bucket; users write only under their own folder
-- ("<user id>/avatar.png").
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "upload own avatar" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "replace own avatar" on storage.objects
    for update to authenticated
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own avatar" on storage.objects
    for delete to authenticated
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
