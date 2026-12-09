/** League-agnostic inputs and outputs of the standings engine. */

export interface EngineTeam {
  id: string;
  conference: string;
  division: string;
}

export interface EngineGame {
  gameId: string;
  /** Matched against rules.standings.countedGameKinds, e.g. "regular". */
  kind: string;
  homeTeamId: string;
  awayTeamId: string;
  final: boolean;
  /** Present for final games. */
  homeScore?: number;
  awayScore?: number;
}

/** A guess for a game not yet final. `null` winner = tie. */
export interface EnginePick {
  gameId: string;
  winnerTeamId: string | null;
}

export interface Rec {
  wins: number;
  losses: number;
  ties: number;
}

export interface TeamRow {
  teamId: string;
  conference: string;
  division: string;
  overall: Rec;
  divisionRec: Rec;
  conferenceRec: Rec;
  /** Points only count final games (picks have no score). */
  pointsFor: number;
  pointsAgainst: number;
  winPct: number;
  strengthOfVictory: number;
  strengthOfSchedule: number;
}

export interface PlacedTeam {
  teamId: string;
  /** Label of the tiebreak step that put this team above the next one. */
  decidedBy?: string;
}

export interface SeededTeam extends PlacedTeam {
  /** 1-based position in the conference; ≤ seedsPerConference = in. */
  seed: number;
  divisionWinner: boolean;
  /** Tier label from rules.postseason.tiers ("Wild Card round"…), or null. */
  tier: string | null;
}

export interface StandingsResult {
  teams: Record<string, TeamRow>;
  divisions: { conference: string; division: string; order: PlacedTeam[] }[];
  conferences: { conference: string; order: SeededTeam[] }[];
  /** Picks that were not applied (unknown game, game already final, tie not allowed). */
  ignoredPicks: { gameId: string; reason: string }[];
}
