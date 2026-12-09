/**
 * "Can these all happen at once?" — e.g. Packers make the playoffs AND Lions
 * miss. Returns one concrete scenario (picks for every open game) if found.
 *
 * - "possible" is exact: the scenario is checked with the standings engine.
 * - "impossible" is exact but only detected for clear-cut cases (a record
 *   bound: even the best case can't work, or conditions contradict).
 * - "notFound" means the search ran out of tries; very likely impossible,
 *   but not proven (2^n outcomes can't all be checked).
 */
import type { LeagueRules } from "../rules/types";
import { computeStandings } from "./engine";
import type { EngineGame, EnginePick, EngineTeam, StandingsResult } from "./types";

export interface Goal {
  teamId: string;
  want: "make" | "miss";
}

export type GoalResult =
  | {
      status: "possible";
      /** Picks for every open game (your own picks included). */
      picks: EnginePick[];
      /** Final seed of each goal team in that scenario. */
      seeds: Record<string, number>;
      tries: number;
    }
  | { status: "impossible"; reason: string; teamId?: string }
  | { status: "notFound"; tries: number };

export interface GoalOptions {
  /**
   * Teams already proven out / in (e.g. official clinch markers). Final for the
   * rest of the season, so later picks can't change them.
   */
  eliminated?: string[];
  clinched?: string[];
  /** Max standings evaluations (≈1 ms each). */
  budget?: number;
  seed?: number;
  onProgress?: (p: number) => void;
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const yieldToUi = () => new Promise<void>((r) => setTimeout(r, 0));

// ---------------------------------------------------------------------------
// Exact bounds

/**
 * Clear-cut impossibility from records alone. Uses win% only, counting a
 * possible tie in win% as "could go either way", so it never claims
 * impossible wrongly.
 */
export function boundCheck(
  rules: LeagueRules,
  teams: EngineTeam[],
  base: StandingsResult,
  openCount: Map<string, number>,
  goal: Goal,
  name: (id: string) => string,
): string | null {
  const tv = rules.standings.tieValue ?? 0.5;
  const gamesPlayed = (id: string) => {
    const r = base.teams[id].overall;
    return r.wins + r.losses + r.ties;
  };
  const total = (id: string) => gamesPlayed(id) + (openCount.get(id) ?? 0);
  const maxPct = (id: string) => {
    const r = base.teams[id].overall;
    return (r.wins + (openCount.get(id) ?? 0) + tv * r.ties) / total(id);
  };
  const minPct = (id: string) => {
    const r = base.teams[id].overall;
    return (r.wins + tv * r.ties) / total(id);
  };

  const me = teams.find((t) => t.id === goal.teamId)!;
  const conf = teams.filter((t) => t.conference === me.conference && t.id !== me.id);
  const rivals = conf.filter((t) => t.division === me.division);
  const { seedsPerConference: seeds, divisionWinnerSeeds } = rules.postseason;
  const divisionsInConf = new Set(teams.filter((t) => t.conference === me.conference).map((t) => t.division)).size;
  const wildcards = divisionWinnerSeeds ? seeds - divisionsInConf : seeds;

  if (goal.want === "make") {
    // Teams certain to finish with a better win% even if `me` wins out.
    const ahead = conf.filter((t) => minPct(t.id) > maxPct(me.id));
    if (divisionWinnerSeeds) {
      const canWinDivision = !rivals.some((t) => minPct(t.id) > maxPct(me.id));
      const nonWinnersAhead = ahead.length - new Set(ahead.map((t) => t.division)).size;
      if (!canWinDivision && nonWinnersAhead >= wildcards)
        return `Even if ${name(me.id)} win every remaining game, they can't win their division and at least ${wildcards} wild-card teams are certain to finish with a better record.`;
    } else if (ahead.length >= seeds)
      return `Even if ${name(me.id)} win every remaining game, ${ahead.length} teams are certain to finish with a better record.`;
  } else {
    // Teams that could finish level with or ahead of `me` even if `me` loses out.
    const couldPass = conf.filter((t) => maxPct(t.id) >= minPct(me.id));
    if (divisionWinnerSeeds) {
      if (!rivals.some((t) => maxPct(t.id) >= minPct(me.id)))
        return `${name(me.id)} have clinched their division: no rival can catch them.`;
      // One of couldPass is the division winner ahead of `me`; the rest are the most wild cards that can pass.
      if (couldPass.length - 1 < wildcards)
        return `${name(me.id)} have clinched a playoff spot: not enough teams can still pass them.`;
    } else if (couldPass.length < seeds)
      return `${name(me.id)} have clinched a playoff spot: not enough teams can still pass them.`;
  }
  return null;
}

/**
 * Division winners always make it (NFL): if every team in a division must miss
 * or can't possibly win it, the goals contradict.
 */
function divisionCheck(
  rules: LeagueRules,
  teams: EngineTeam[],
  base: StandingsResult,
  openCount: Map<string, number>,
  wants: Map<string, Goal["want"]>,
  name: (id: string) => string,
): string | null {
  if (!rules.postseason.divisionWinnerSeeds) return null;
  const tv = rules.standings.tieValue ?? 0.5;
  const pctBound = (id: string, best: boolean) => {
    const r = base.teams[id].overall;
    const open = openCount.get(id) ?? 0;
    return (r.wins + (best ? open : 0) + tv * r.ties) / (r.wins + r.losses + r.ties + open);
  };
  const divisions = new Map<string, EngineTeam[]>();
  for (const t of teams) divisions.set(`${t.conference} ${t.division}`, [...(divisions.get(`${t.conference} ${t.division}`) ?? []), t]);
  for (const [label, members] of divisions) {
    if (!members.some((t) => wants.get(t.id) === "miss")) continue;
    const cantWin = (t: EngineTeam) => members.some((o) => o.id !== t.id && pctBound(o.id, false) > pctBound(t.id, true));
    if (members.every((t) => wants.get(t.id) === "miss" || cantWin(t))) {
      const missing = members.filter((t) => wants.get(t.id) === "miss").map((t) => name(t.id));
      return `Someone has to win the ${label}, and division winners always make the playoffs, so ${missing.join(", ")} can't all miss.`;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------

export async function findScenario(
  rules: LeagueRules,
  teams: EngineTeam[],
  games: EngineGame[],
  picks: EnginePick[],
  goals: Goal[],
  name: (teamId: string) => string,
  { budget = 3000, seed = 1, onProgress, eliminated = [], clinched = [] }: GoalOptions = {},
): Promise<GoalResult> {
  if (!goals.length) return { status: "impossible", reason: "Add at least one condition." };

  // Contradictions.
  const wants = new Map<string, Goal["want"]>();
  for (const g of goals) {
    const prev = wants.get(g.teamId);
    if (prev && prev !== g.want)
      return { status: "impossible", reason: `${name(g.teamId)} can't both make and miss the playoffs.`, teamId: g.teamId };
    wants.set(g.teamId, g.want);
  }

  // Known outcomes (official clinch markers).
  for (const [id, want] of wants) {
    if (want === "make" && eliminated.includes(id))
      return { status: "impossible", reason: `${name(id)} have been eliminated from playoff contention.`, teamId: id };
    if (want === "miss" && clinched.includes(id))
      return { status: "impossible", reason: `${name(id)} have already clinched a playoff spot.`, teamId: id };
  }

  const counted = new Set(rules.standings.countedGameKinds);
  const picked = new Set(picks.map((p) => p.gameId));
  const open = games.filter((g) => !g.final && counted.has(g.kind) && !picked.has(g.gameId));
  const openCount = new Map<string, number>();
  for (const g of open) for (const id of [g.homeTeamId, g.awayTeamId]) openCount.set(id, (openCount.get(id) ?? 0) + 1);

  // Exact bounds, per goal.
  const base = computeStandings(rules, teams, games, picks);
  for (const g of wants.entries()) {
    const reason = boundCheck(rules, teams, base, openCount, { teamId: g[0], want: g[1] }, name);
    if (reason) return { status: "impossible", reason, teamId: g[0] };
  }
  const divReason = divisionCheck(rules, teams, base, openCount, wants, name);
  if (divReason) return { status: "impossible", reason: divReason };

  const seeds = rules.postseason.seedsPerConference;
  const evaluate = (outcomes: string[]) => {
    const s = computeStandings(rules, teams, games, [...picks, ...open.map((g, i) => ({ gameId: g.gameId, winnerTeamId: outcomes[i] }))]);
    const seedOf = new Map(s.conferences.flatMap((c) => c.order.map((t) => [t.teamId, t.seed] as const)));
    let satisfied = 0;
    let distance = 0;
    for (const [id, want] of wants) {
      const sd = seedOf.get(id)!;
      const ok = want === "make" ? sd <= seeds : sd > seeds;
      if (ok) satisfied++;
      else distance += want === "make" ? sd - seeds : seeds + 1 - sd;
    }
    return { satisfied, score: satisfied - distance / 100, seedOf };
  };

  const rand = mulberry32(seed);
  // Tilt toward the goals: "make" teams win, "miss" teams lose (when it isn't a conflict).
  const lean = (g: EngineGame, strength: number): string => {
    const h = wants.get(g.homeTeamId), a = wants.get(g.awayTeamId);
    const homeScore = (h === "make" ? 1 : h === "miss" ? -1 : 0) - (a === "make" ? 1 : a === "miss" ? -1 : 0);
    const pHome = homeScore > 0 ? strength : homeScore < 0 ? 1 - strength : 0.5;
    return rand() < pHome ? g.homeTeamId : g.awayTeamId;
  };

  let tries = 0;
  const done = (outcomes: string[], seedOf: Map<string, number>): GoalResult => ({
    status: "possible",
    picks: [...picks, ...open.map((g, i) => ({ gameId: g.gameId, winnerTeamId: outcomes[i] }))],
    seeds: Object.fromEntries([...wants.keys()].map((id) => [id, seedOf.get(id)!])),
    tries,
  });
  const tick = async () => {
    tries++;
    if (tries % 50 === 0) {
      onProgress?.(Math.min(1, tries / budget));
      await yieldToUi();
    }
  };

  // Phase 1: tilted random scenarios (fast when the goals are plausible).
  let best: { outcomes: string[]; score: number } | null = null;
  const phase1 = Math.floor(budget * 0.25);
  for (let s = 0; s < phase1; s++) {
    const outcomes = open.map((g) => lean(g, 0.5 + 0.5 * rand()));
    const r = evaluate(outcomes);
    await tick();
    if (r.satisfied === wants.size) return done(outcomes, r.seedOf);
    if (!best || r.score > best.score) best = { outcomes, score: r.score };
  }

  // Phase 2: local search — flip single results that keep or improve the score; restart when stuck.
  let cur = best ?? { outcomes: open.map((g) => lean(g, 0.9)), score: -Infinity };
  while (tries < budget && open.length) {
    let improved = false;
    for (const i of open.map((_, k) => k).sort(() => rand() - 0.5)) {
      if (tries >= budget) break;
      const g = open[i];
      const next = [...cur.outcomes];
      next[i] = next[i] === g.homeTeamId ? g.awayTeamId : g.homeTeamId;
      const r = evaluate(next);
      await tick();
      if (r.satisfied === wants.size) return done(next, r.seedOf);
      if (r.score > cur.score || (r.score === cur.score && rand() < 0.3)) {
        if (r.score > cur.score) improved = true;
        cur = { outcomes: next, score: r.score };
      }
    }
    if (!improved) {
      const outcomes = open.map((g) => lean(g, 0.6 + 0.4 * rand()));
      cur = { outcomes, score: evaluate(outcomes).score };
      await tick();
    }
  }
  onProgress?.(1);
  return { status: "notFound", tries };
}
