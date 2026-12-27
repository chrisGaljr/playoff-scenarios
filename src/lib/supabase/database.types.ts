// Hand-written to match supabase/migrations/.
// Replace with `supabase gen types typescript` output once the CLI is linked.

export type Sport = "nba" | "nfl" | "ucl" | "cfb";
export type BetMarket = "moneyline" | "spread";
export type BetStatus = "open" | "won" | "lost" | "push" | "void";
export type LedgerKind = "grant" | "stake" | "payout" | "refund" | "adjustment";

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Profile = {
  id: string;
  display_name: string;
  avatar_path: string | null;
  created_at: string;
};

export type Season = {
  id: string;
  sport: Sport;
  label: string;
  starts_at: string;
  ends_at: string;
  starting_bankroll: number;
  min_stake: number;
  max_stake: number;
  bracket_locks_at: string | null;
  scoring: Record<string, unknown>;
};

export type Bet = {
  id: string;
  season_id: string;
  user_id: string;
  game_id: string;
  team_id: string;
  market: BetMarket;
  line: number | null;
  odds: number;
  stake: number;
  status: BetStatus;
  payout: number | null;
  game_starts_at: string;
  placed_at: string;
  settled_at: string | null;
};

export type BracketPick = {
  season_id: string;
  user_id: string;
  slot_id: string;
  winner_team_id: string;
  games: number | null;
  margin: number | null;
  points: number | null;
  scored_at: string | null;
  updated_at: string;
};

export type League = {
  id: string;
  name: string;
  description: string;
  owner_id: string;
  is_public: boolean;
  invite_code: string;
  created_at: string;
};

export type SeasonStanding = {
  season_id: string;
  user_id: string;
  display_name: string;
  avatar_path: string | null;
  cash: number;
  at_risk: number;
  net_worth: number;
  bracket_points: number;
  bets_won: number;
  bets_lost: number;
  /** Picks are locked and the bracket is complete, so anyone can open it. */
  bracket_public: boolean;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, { id: string; display_name: string; avatar_path?: string | null }, { display_name?: string; avatar_path?: string | null }>;
      seasons: Table<Season, Omit<Season, "starting_bankroll" | "min_stake" | "max_stake" | "scoring"> & Partial<Season>>;
      season_entries: Table<{ season_id: string; user_id: string; joined_at: string }, never, never>;
      bets: Table<Bet, never, never>;
      ledger: Table<
        { id: number; season_id: string; user_id: string; kind: LedgerKind; amount: number; bet_id: string | null; created_at: string },
        never,
        never
      >;
      bracket_picks: Table<
        BracketPick,
        { season_id: string; user_id: string; slot_id: string; winner_team_id: string; games?: number | null; margin?: number | null },
        { winner_team_id?: string; games?: number | null; margin?: number | null }
      >;
      leagues: Table<
        League,
        { name: string; owner_id: string; description?: string; is_public?: boolean },
        { name?: string; description?: string; is_public?: boolean }
      >;
      league_members: Table<{ league_id: string; user_id: string; joined_at: string }, never, never>;
    };
    Views: {
      season_standings: { Row: SeasonStanding; Relationships: [] };
      league_standings: { Row: SeasonStanding & { league_id: string }; Relationships: [] };
    };
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      save_bracket: {
        Args: { p_season: string; p_picks: { slot_id: string; winner_team_id: string; games: number | null; margin: number | null }[] };
        Returns: undefined;
      };
      join_season: { Args: { p_season: string }; Returns: undefined };
      join_league: { Args: { p_code?: string; p_league?: string }; Returns: string };
      rotate_invite_code: { Args: { p_league: string }; Returns: string };
      league_by_invite: {
        Args: { p_code: string };
        Returns: { id: string; name: string; description: string; owner_name: string; member_count: number }[];
      };
    };
    Enums: {
      sport: Sport;
      bet_market: BetMarket;
      bet_status: BetStatus;
      ledger_kind: LedgerKind;
    };
    CompositeTypes: Record<string, never>;
  };
};
