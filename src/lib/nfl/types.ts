/**
 * NFL playoff-scenarios data model (draft — refine freely).
 *
 * Team ids are the UUIDs used in the existing `nflmatches` collection,
 * so mock data can later be swapped for real data without remapping.
 */

export type Conference = "AFC" | "NFC";
export type Division = "East" | "North" | "South" | "West";

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------

export interface Team {
  id: string; // nflmatches homeTeam.id / awayTeam.id
  abbr: string; // "KC"
  location: string; // "Kansas City"
  name: string; // "Chiefs"
  fullName: string; // "Kansas City Chiefs" (matches nflmatches fullName)
  conference: Conference;
  division: Division;
}

// Playoff format and tiebreakers: config/leagues/nfl.json (types in src/lib/rules).

// ---------------------------------------------------------------------------
// Games
// ---------------------------------------------------------------------------

/** Mirrors nflmatches.seasonType. */
export type SeasonType = "PRE" | "REG" | "POST";

export type GameStatus = "SCHEDULED" | "IN_PROGRESS" | "FINAL";

export interface Game {
  gameId: string;
  season: number;
  seasonType: SeasonType;
  week: number;
  gameTime: string; // ISO 8601, UTC
  homeTeamId: string;
  awayTeamId: string;
  status: GameStatus;
  /** Set once the game has started. */
  homeScore?: number;
  awayScore?: number;
  neutralSite?: boolean;
}

// Standings types (records, seeds, tiebreak labels) live in src/lib/standings/types.ts.

// ---------------------------------------------------------------------------
// Scenarios (user "what if" picks)
// ---------------------------------------------------------------------------

/** A pick for a game not yet final. `null` winner = pick a tie. */
export interface GamePick {
  gameId: string;
  winnerTeamId: string | null;
}

export interface Scenario {
  scenarioId: string;
  season: number;
  name: string;
  /** Teams the user is following, e.g. "what does Miami need?". */
  focusTeamIds: string[];
  picks: GamePick[];
  createdBy?: string; // user id, once auth exists
  createdAt: string;
  updatedAt: string;
}
