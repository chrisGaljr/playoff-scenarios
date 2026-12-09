/**
 * "What does team X need?" — answered by simulation on top of the standings
 * engine. Games you already picked stay fixed; every other remaining game is
 * a coin flip (no ties). Results are estimates, not mathematical proofs.
 */
import type { LeagueRules } from "../rules/types";
import { computeStandings } from "./engine";
import type { EngineGame, EnginePick, EngineTeam, StandingsResult } from "./types";

export interface RootingItem {
  gameId: string;
  /** Result that helps the team: winner id (or null = doesn't matter). */
  rootFor: string;
  rootAgainst: string;
  /** Playoff chance when rootFor wins vs when it loses (0–1). */
  pctIfRootForWins: number;
  pctIfRootForLoses: number;
}

export interface PathResult {
  /** Picks for every open game under which the team is in — the toughest such
   *  path found: as many team losses and unhelpful results as it can afford. */
  picks: EnginePick[];
  seed: number;
  /** Results in `picks` that the team needs: flipping any one knocks it out. */
  required: EnginePick[];
}

export interface TeamOutlook {
  teamId: string;
  sims: number;
  playoffPct: number;
  /** seedCounts[k] = sims in which the team finished seed k+1. */
  seedCounts: number[];
  /** Chance if the team wins all its open games; null if it has none. */
  ifWinsOutPct: number | null;
  /** Open games ordered by how much they move the team's chance. */
  rooting: RootingItem[];
  path: PathResult | null;
}

export interface AnalyzeOptions {
  sims?: number;
  seed?: number;
  /** Called between batches with progress 0–1 (lets a UI repaint). */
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

export async function analyzeTeam(
  rules: LeagueRules,
  teams: EngineTeam[],
  games: EngineGame[],
  picks: EnginePick[],
  teamId: string,
  { sims = 2000, seed = 1, onProgress }: AnalyzeOptions = {},
): Promise<TeamOutlook> {
  const counted = new Set(rules.standings.countedGameKinds);
  const picked = new Map(picks.map((p) => [p.gameId, p.winnerTeamId]));
  const open = games.filter((g) => !g.final && counted.has(g.kind) && !picked.has(g.gameId));
  const teamGames = open.filter((g) => g.homeTeamId === teamId || g.awayTeamId === teamId);
  const seeds = rules.postseason.seedsPerConference;

  const seedOf = (s: StandingsResult) => {
    for (const c of s.conferences) {
      const t = c.order.find((x) => x.teamId === teamId);
      if (t) return t.seed;
    }
    throw new Error(`team ${teamId} not in standings`);
  };
  const run = (outcomes: (string | null)[]) =>
    seedOf(computeStandings(rules, teams, games, [...picks, ...open.map((g, i) => ({ gameId: g.gameId, winnerTeamId: outcomes[i] }))]));

  const rand = mulberry32(seed);
  const flip = (g: EngineGame) => (rand() < 0.5 ? g.homeTeamId : g.awayTeamId);

  // --- main simulation, keeping per-game conditional counts -------------------
  const seedCounts = new Array<number>(teams.filter((t) => t.conference === teams.find((x) => x.id === teamId)!.conference).length).fill(0);
  const homeWins = new Array<number>(open.length).fill(0);
  const inWhenHomeWins = new Array<number>(open.length).fill(0);
  let made = 0;
  let firstSuccess: (string | null)[] | null = null;
  const BATCH = 100;

  for (let s = 0; s < sims; s++) {
    const outcomes = open.map(flip);
    const seedHere = run(outcomes);
    const isIn = seedHere <= seeds;
    seedCounts[seedHere - 1]++;
    if (isIn) {
      made++;
      firstSuccess ??= outcomes;
    }
    outcomes.forEach((w, i) => {
      if (w === open[i].homeTeamId) {
        homeWins[i]++;
        if (isIn) inWhenHomeWins[i]++;
      }
    });
    if (s % BATCH === BATCH - 1) {
      onProgress?.((s + 1) / (sims * 1.5));
      await yieldToUi();
    }
  }

  // --- if the team wins out ----------------------------------------------------
  let ifWinsOutPct: number | null = null;
  let winOutSuccess: (string | null)[] | null = null;
  if (teamGames.length) {
    const n = Math.floor(sims / 2);
    let inCount = 0;
    for (let s = 0; s < n; s++) {
      const outcomes = open.map((g) => (g.homeTeamId === teamId || g.awayTeamId === teamId ? teamId : flip(g)));
      if (run(outcomes) <= seeds) {
        inCount++;
        winOutSuccess ??= outcomes;
      }
      if (s % BATCH === BATCH - 1) {
        onProgress?.((sims + s + 1) / (sims * 1.5));
        await yieldToUi();
      }
    }
    ifWinsOutPct = inCount / n;
  }

  // --- rooting guide -----------------------------------------------------------
  const rooting: RootingItem[] = open.map((g, i) => {
    const hw = homeWins[i];
    const aw = sims - hw;
    const pHome = hw ? inWhenHomeWins[i] / hw : 0;
    const pAway = aw ? (made - inWhenHomeWins[i]) / aw : 0;
    const homeHelps = pHome >= pAway;
    return {
      gameId: g.gameId,
      rootFor: homeHelps ? g.homeTeamId : g.awayTeamId,
      rootAgainst: homeHelps ? g.awayTeamId : g.homeTeamId,
      pctIfRootForWins: homeHelps ? pHome : pAway,
      pctIfRootForLoses: homeHelps ? pAway : pHome,
    };
  });
  // Biggest swing first.
  rooting.sort((a, b) => b.pctIfRootForWins - b.pctIfRootForLoses - (a.pctIfRootForWins - a.pctIfRootForLoses));

  // --- one concrete path in ----------------------------------------------------
  // Try: team wins out + every other game goes the helpful way; else a sim that worked.
  const greedy = open.map((g) =>
    g.homeTeamId === teamId || g.awayTeamId === teamId ? teamId : rooting.find((r) => r.gameId === g.gameId)!.rootFor,
  );
  const candidate = [greedy, winOutSuccess, firstSuccess].find((o) => o && run(o) <= seeds) ?? null;

  let path: PathResult | null = null;
  if (candidate) {
    // Make the path as demanding as possible while staying in: first let the team
    // lose what it can afford, then let other games go against it. What's left
    // in the team's favour is what it actually needs.
    const swing = new Map(rooting.map((r) => [r.gameId, r.pctIfRootForWins - r.pctIfRootForLoses]));
    const isTeamGame = (g: EngineGame) => g.homeTeamId === teamId || g.awayTeamId === teamId;
    const order = open
      .map((g, i) => ({ g, i }))
      .sort((a, b) => Number(isTeamGame(b.g)) - Number(isTeamGame(a.g)) || swing.get(a.g.gameId)! - swing.get(b.g.gameId)!);
    for (const { g, i } of order) {
      const r = rooting.find((x) => x.gameId === g.gameId)!;
      const unhelpful = isTeamGame(g) ? (g.homeTeamId === teamId ? g.awayTeamId : g.homeTeamId) : r.rootAgainst;
      if (candidate[i] === unhelpful) continue;
      const tryIt = [...candidate];
      tryIt[i] = unhelpful;
      if (run(tryIt) <= seeds) candidate[i] = unhelpful;
    }

    const required: EnginePick[] = [];
    open.forEach((g, i) => {
      const flipped = [...candidate];
      flipped[i] = candidate[i] === g.homeTeamId ? g.awayTeamId : g.homeTeamId;
      if (run(flipped) > seeds) required.push({ gameId: g.gameId, winnerTeamId: candidate[i] });
    });
    path = {
      picks: open.map((g, i) => ({ gameId: g.gameId, winnerTeamId: candidate[i] })),
      seed: run(candidate),
      required,
    };
  }
  onProgress?.(1);

  return { teamId, sims, playoffPct: made / sims, seedCounts, ifWinsOutPct, rooting, path };
}
