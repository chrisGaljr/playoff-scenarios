/**
 * Shape of config/leagues/<league>.json. Keep in sync with
 * config/leagues/league-rules.schema.json (editor validation).
 *
 * The JSON decides WHICH tiebreak steps run and in WHAT order; each step
 * `type` maps to code in the standings engine. Reordering, removing or
 * re-parameterising steps is JSON-only; a brand-new step type needs code.
 */

export interface LeagueRules {
  league: string; // file name without .json, e.g. "nfl"
  name: string;
  season: number;
  rulesVersion: string;
  sources: RuleSource[];
  structure: { conferences: ConferenceDef[] };
  standings: StandingsRules;
  postseason: PostseasonRules;
  tiebreakers: TiebreakerRules;
}

export interface RuleSource {
  url: string | null;
  checked: string; // ISO date
  covers: "tiebreakers" | "postseason" | "standings" | "structure";
  note?: string;
}

export interface ConferenceDef {
  id: string;
  divisions: string[];
}

export interface StandingsRules {
  rankBy: "winPct";
  /** Value of a tie in win %, e.g. 0.5 (NFL). null = ties don't happen. */
  tieValue: number | null;
  /** Game kinds that count toward standings and tiebreakers. */
  countedGameKinds: string[];
}

// ---------------------------------------------------------------------------
// Postseason

export type SeedRange = [first: number, last: number];

export interface PostseasonRules {
  seedsPerConference: number;
  /** Seeds reserved for division winners, e.g. [1, 4]; null if none. */
  divisionWinnerSeeds: SeedRange | null;
  tiers: SeedTier[];
  playIn: PlayInRules | null;
}

export interface SeedTier {
  seeds: SeedRange;
  kind: "bye" | "playoffs" | "playIn";
  label: string;
}

/** "seed:7", "winner:7v8", "loser:7v8" */
export type PlayInSlot = `seed:${number}` | `winner:${string}` | `loser:${string}`;
/** "seed:8", "game:last", "eliminated" */
export type PlayInOutcome = `seed:${number}` | `game:${string}` | "eliminated";

export interface PlayInRules {
  games: {
    id: string;
    home: PlayInSlot;
    away: PlayInSlot;
    winner: PlayInOutcome;
    loser: PlayInOutcome;
  }[];
}

// ---------------------------------------------------------------------------
// Tiebreakers

export type OpponentSet =
  | "tiedTeams" // head-to-head among the tied teams
  | "division"
  | "conference"
  | "common" // opponents every tied team has played
  | "postseasonEligibleSameConference"
  | "postseasonEligibleOtherConference";

export type GameSet = "all" | "division" | "conference" | "common";

interface StepBase {
  label: string;
  note?: string;
}

export type TiebreakStep =
  | (StepBase & {
      type: "winPct";
      vs: OpponentSet;
      /** Skip step unless each tied team has at least this many such games. */
      minGames?: number;
      /** Head-to-head only counts if one team beat (or lost to) all others. */
      sweepOnly?: boolean;
      /** Skip step unless all tied teams share a division. */
      onlyIfSameDivision?: boolean;
    })
  | (StepBase & { type: "divisionWinner" })
  | (StepBase & { type: "strengthOfVictory" })
  | (StepBase & { type: "strengthOfSchedule" })
  | (StepBase & { type: "pointsRank"; among: "conference" | "league" })
  | (StepBase & { type: "netPoints"; games: GameSet })
  | (StepBase & { type: "netTouchdowns"; games: GameSet })
  | (StepBase & { type: "random" });

export type StepType = TiebreakStep["type"];

export interface RestartRule {
  procedure: "twoTeam" | "multiTeam";
  restartAtStep: number; // 1-based
}

export interface MultiTeamProcedure {
  steps: TiebreakStep[] | "sameAsTwoTeam";
  /**
   * topOnly    — each step only advances the single best team (NFL).
   * partitions — a step ranks every team it separates; teams still level
   *              re-break from the start (NBA "partial break").
   */
  advance: "topOnly" | "partitions";
  whenTwoRemain: RestartRule;
  whenThreeOrMoreRemain: RestartRule;
}

export interface TiebreakProcedure {
  appliesTo: "sameDivision" | "differentDivisions" | "any";
  /** First keep only the best team from each division (NFL wild card). */
  reduceToDivisionLeaders?: boolean;
  twoTeam: { steps: TiebreakStep[] };
  multiTeam: MultiTeamProcedure;
}

export interface TiebreakerRules {
  breakDivisionTiesFirst: boolean;
  /** A division-title tiebreak result is used for nothing else (NBA). */
  divisionTieOnlyDecidesDivision?: boolean;
  /** Who counts as "postseason eligible" for those winPct steps. */
  postseasonEligible?: { topN: number; includeTiedAtCutoff: boolean };
  procedures: Record<string, TiebreakProcedure>;
  /** Seeding passes in order, each naming the procedure it uses. */
  seedingOrder: { seeds: "all" | "divisionWinners" | "wildCards"; procedure: string }[];
}
