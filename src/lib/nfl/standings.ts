/** NFL adapter for the league-agnostic standings engine. */
import type { LeagueRules } from "../rules/types";
import { computeStandings } from "../standings/engine";
import { analyzeTeam, type AnalyzeOptions, type TeamOutlook } from "../standings/scenarios";
import { findScenario, type Goal, type GoalOptions, type GoalResult } from "../standings/goals";
import type { EngineGame, EnginePick, StandingsResult } from "../standings/types";
import { teams } from "./teams";
import type { Game, GamePick, SeasonType } from "./types";

const KIND: Record<SeasonType, string> = { PRE: "preseason", REG: "regular", POST: "postseason" };

export function toEngineGame(g: Game): EngineGame {
  return {
    gameId: g.gameId,
    kind: KIND[g.seasonType],
    homeTeamId: g.homeTeamId,
    awayTeamId: g.awayTeamId,
    final: g.status === "FINAL",
    homeScore: g.homeScore,
    awayScore: g.awayScore,
  };
}

const engineTeams = teams.map((t) => ({ id: t.id, conference: t.conference, division: t.division }));

function checkRules(rules: LeagueRules) {
  if (rules.league !== "nfl") throw new Error(`expected NFL rules, got "${rules.league}"`);
}

export function computeNflStandings(rules: LeagueRules, games: Game[], picks: GamePick[] = []): StandingsResult {
  checkRules(rules);
  return computeStandings(rules, engineTeams, games.map(toEngineGame), picks as EnginePick[]);
}

/** One scenario where every goal holds (e.g. GB make + DET miss), if one can be found. */
export function findNflScenario(
  rules: LeagueRules,
  games: Game[],
  picks: GamePick[],
  goals: Goal[],
  options?: GoalOptions,
): Promise<GoalResult> {
  checkRules(rules);
  const name = (id: string) => teams.find((t) => t.id === id)?.name ?? id;
  return findScenario(rules, engineTeams, games.map(toEngineGame), picks as EnginePick[], goals, name, options);
}

/** Playoff odds, rooting guide and one path in for an NFL team. */
export function analyzeNflTeam(
  rules: LeagueRules,
  games: Game[],
  picks: GamePick[],
  teamId: string,
  options?: AnalyzeOptions,
): Promise<TeamOutlook> {
  checkRules(rules);
  return analyzeTeam(rules, engineTeams, games.map(toEngineGame), picks as EnginePick[], teamId, options);
}
