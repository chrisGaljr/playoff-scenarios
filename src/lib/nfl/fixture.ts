/**
 * Frozen snapshot of the real 2026 NFL season (saved 2026-12-08, final
 * through week 13). Never updated automatically: it is the fixed data set
 * for tests and local development. Live data plugs in later.
 * The data files live in fixtures/nfl/ and are not part of the repository.
 */
import raw from "../../../fixtures/nfl/nfl-2026-through-wk13.json";
import rawOdds from "../../../fixtures/nfl/nfl-2026-through-wk13-odds.json";
import type { Game } from "./types";

/** Official standings at the same moment: the expected results for tests. */
export interface ReferenceStandingRow {
  teamId: string;
  abbr: string;
  conference: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  divisionRecord: string;
  conferenceRecord: string;
  /** Conference rank 1–16 (1–7 are in the playoffs). */
  playoffSeed: number;
  /** z / y / x / * / e, see clincherLegend. */
  clincher: string | null;
}

export interface NflFixture {
  source: string;
  fetchedAt: string;
  season: number;
  throughWeek: number;
  clincherLegend: Record<string, string>;
  games: Game[];
  referenceStandings: ReferenceStandingRow[];
}

export const nflFixture = raw as NflFixture;

/** Playoff odds at the same moment (records verified identical). */
export interface OddsRow {
  teamId: string;
  abbr: string;
  makePlayoffsPct: number;
  winDivisionPct: number;
  makeConfChampPct: number;
  winTitlePct: number;
  projectedWins: number;
  fpi: number;
}

export const nflOdds = rawOdds as { source: string; sourceUpdated: string; teams: OddsRow[] };
