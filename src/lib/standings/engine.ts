/**
 * Standings engine: games + picks + league rules JSON → records, division
 * order and conference seeding. Pure and synchronous, so it runs on the
 * server, in tests, and in the browser on every pick.
 *
 * Which tiebreak steps run, in what order, comes from the rules JSON
 * (config/leagues/<league>.json). This file implements each step `type`.
 */
import type { LeagueRules, TiebreakProcedure, TiebreakStep } from "../rules/types";
import type {
  EngineGame,
  EnginePick,
  EngineTeam,
  PlacedTeam,
  Rec,
  SeededTeam,
  StandingsResult,
  TeamRow,
} from "./types";

/** One game from one team's point of view. */
interface TeamGame {
  opp: string;
  out: 1 | 0 | -1; // win / tie / loss
  pf?: number; // only for final games
  pa?: number;
}

interface Ctx {
  rules: LeagueRules;
  tieValue: number;
  teams: Map<string, EngineTeam>;
  games: Map<string, TeamGame[]>;
  rows: Record<string, TeamRow>;
  divisionOrder: Map<string, number>; // teamId → index within its division
  divisionWinners: Set<string>;
  eligible?: Set<string>; // postseason-eligible teams, computed on demand
}

// ---------------------------------------------------------------------------
// Records

const emptyRec = (): Rec => ({ wins: 0, losses: 0, ties: 0 });

function addOut(r: Rec, out: 1 | 0 | -1) {
  if (out === 1) r.wins++;
  else if (out === -1) r.losses++;
  else r.ties++;
}

function pct(r: Rec, tieValue: number): number | null {
  const g = r.wins + r.losses + r.ties;
  return g ? (r.wins + tieValue * r.ties) / g : null;
}

function recOf(list: TeamGame[]): Rec {
  const r = emptyRec();
  for (const g of list) addOut(r, g.out);
  return r;
}

/** Combined record of several records (e.g. strength of schedule). */
function sumRecs(recs: Rec[]): Rec {
  const r = emptyRec();
  for (const x of recs) {
    r.wins += x.wins;
    r.losses += x.losses;
    r.ties += x.ties;
  }
  return r;
}

// ---------------------------------------------------------------------------
// Tiebreak steps → a score per team (higher is better), or null to skip

function scoreStep(step: TiebreakStep, group: string[], ctx: Ctx): Map<string, number> | null {
  const { teams, games, rows, tieValue } = ctx;
  const t = (id: string) => teams.get(id)!;
  const sameDivision = group.every((id) => t(id).division === t(group[0]).division && t(id).conference === t(group[0]).conference);

  const commonOpps = () => {
    const sets = group.map((id) => new Set(games.get(id)!.map((g) => g.opp)));
    return [...sets[0]].filter((o) => !group.includes(o) && sets.every((s) => s.has(o)));
  };

  /** winPct over each team's games whose opponent passes `filter`. */
  const pctWhere = (filter: (team: string, opp: string) => boolean, minGames = 1) => {
    const out = new Map<string, number>();
    for (const id of group) {
      const list = games.get(id)!.filter((g) => filter(id, g.opp));
      if (list.length < minGames) return null;
      out.set(id, pct(recOf(list), tieValue)!);
    }
    return out;
  };

  const netWhere = (filter: (team: string, opp: string) => boolean) => {
    const out = new Map<string, number>();
    for (const id of group)
      out.set(id, games.get(id)!.filter((g) => g.pf !== undefined && filter(id, g.opp)).reduce((s, g) => s + g.pf! - g.pa!, 0));
    return out;
  };

  switch (step.type) {
    case "winPct": {
      if (step.onlyIfSameDivision && !sameDivision) return null;
      switch (step.vs) {
        case "tiedTeams": {
          const inGroup = (_: string, o: string) => group.includes(o);
          if (!step.sweepOnly) return pctWhere(inGroup);
          // Sweep: one team beat every other team, or lost to every other team.
          const vsAll = (id: string, want: 1 | -1) =>
            group.every((o) => {
              if (o === id) return true;
              const h2h = games.get(id)!.filter((g) => g.opp === o);
              return h2h.length > 0 && h2h.every((g) => g.out === want);
            });
          const sweeper = group.filter((id) => vsAll(id, 1));
          if (sweeper.length === 1) return new Map(group.map((id) => [id, id === sweeper[0] ? 1 : 0]));
          const swept = group.filter((id) => vsAll(id, -1));
          if (swept.length) return new Map(group.map((id) => [id, swept.includes(id) ? -1 : 0]));
          return null;
        }
        case "division":
          return pctWhere((id, o) => t(o).conference === t(id).conference && t(o).division === t(id).division);
        case "conference":
          return pctWhere((id, o) => t(o).conference === t(id).conference);
        case "common": {
          const common = new Set(commonOpps());
          if (!common.size) return null;
          return pctWhere((_, o) => common.has(o), step.minGames ?? 1);
        }
        case "postseasonEligibleSameConference":
        case "postseasonEligibleOtherConference": {
          const eligible = postseasonEligible(ctx);
          const same = step.vs === "postseasonEligibleSameConference";
          return pctWhere((id, o) => eligible.has(o) && (t(o).conference === t(id).conference) === same);
        }
      }
      return null;
    }
    case "divisionWinner":
      return new Map(group.map((id) => [id, ctx.divisionWinners.has(id) ? 1 : 0]));
    case "strengthOfVictory":
      return new Map(group.map((id) => [id, rows[id].strengthOfVictory]));
    case "strengthOfSchedule":
      return new Map(group.map((id) => [id, rows[id].strengthOfSchedule]));
    case "pointsRank": {
      const pool = Object.values(rows).filter((r) => step.among === "league" || r.conference === t(group[0]).conference);
      // Competition ranking: equal values share the best rank.
      const rank = (val: (r: TeamRow) => number, id: string) => 1 + pool.filter((r) => val(r) > val(rows[id])).length;
      return new Map(group.map((id) => [id, -(rank((r) => r.pointsFor, id) + rank((r) => -r.pointsAgainst, id))]));
    }
    case "netPoints":
      switch (step.games) {
        case "all":
          return netWhere(() => true);
        case "conference":
          return netWhere((id, o) => t(o).conference === t(id).conference);
        case "division":
          return netWhere((id, o) => t(o).conference === t(id).conference && t(o).division === t(id).division);
        case "common": {
          const common = new Set(commonOpps());
          return common.size ? netWhere((_, o) => common.has(o)) : null;
        }
      }
      return null;
    case "netTouchdowns":
      return null; // No touchdown data yet: step is skipped.
    case "random":
      // Stand-in for a coin toss / drawing: stable per team and season.
      return new Map(group.map((id) => [id, hash(`${ctx.rules.season}:${id}`)]));
  }
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Teams with a top-N record in their conference, including ties at the cutoff. */
function postseasonEligible(ctx: Ctx): Set<string> {
  if (ctx.eligible) return ctx.eligible;
  const cfg = ctx.rules.tiebreakers.postseasonEligible ?? { topN: Infinity, includeTiedAtCutoff: true };
  const eligible = new Set<string>();
  for (const conf of ctx.rules.structure.conferences) {
    const rows = Object.values(ctx.rows).filter((r) => r.conference === conf.id).sort((a, b) => b.winPct - a.winPct);
    const cutoff = rows[Math.min(cfg.topN, rows.length) - 1]?.winPct;
    rows.forEach((r, i) => {
      if (i < cfg.topN || (cfg.includeTiedAtCutoff && r.winPct === cutoff)) eligible.add(r.teamId);
    });
  }
  return (ctx.eligible = eligible);
}

// ---------------------------------------------------------------------------
// Applying a procedure to a tied group

const multiSteps = (p: TiebreakProcedure) => (p.multiTeam.steps === "sameAsTwoTeam" ? p.twoTeam.steps : p.multiTeam.steps);

/** Groups ids into tiers of equal score, best first. */
function tiers(ids: string[], score: (id: string) => number): string[][] {
  const sorted = [...ids].sort((a, b) => score(b) - score(a));
  const out: string[][] = [];
  for (const id of sorted) {
    const last = out.at(-1);
    if (last && score(last[0]) === score(id)) last.push(id);
    else out.push([id]);
  }
  return out;
}

/** "topOnly": find the single best team; steps that only shrink the group restart per the rules. */
function pickBest(cands: string[], proc: TiebreakProcedure, which: "twoTeam" | "multiTeam", start: number, ctx: Ctx): { best: string; label: string } {
  const steps = which === "twoTeam" ? proc.twoTeam.steps : multiSteps(proc);
  for (let i = start - 1; i < steps.length; i++) {
    const sc = scoreStep(steps[i], cands, ctx);
    if (!sc) continue;
    const max = Math.max(...cands.map((c) => sc.get(c)!));
    const top = cands.filter((c) => sc.get(c) === max);
    if (top.length === cands.length) continue;
    if (top.length === 1) return { best: top[0], label: steps[i].label };
    const rr = top.length === 2 ? proc.multiTeam.whenTwoRemain : proc.multiTeam.whenThreeOrMoreRemain;
    return pickBest(top, proc, rr.procedure, rr.restartAtStep, ctx);
  }
  // Only reachable if the rules have no final "random" step.
  return { best: [...cands].sort()[0], label: "Unbroken tie (no deciding step)" };
}

/** Best team per division among `ids`, by the division order already computed. */
function divisionLeaders(ids: string[], ctx: Ctx): string[] {
  const best = new Map<string, string>();
  for (const id of ids) {
    const t = ctx.teams.get(id)!;
    const key = `${t.conference}/${t.division}`;
    const cur = best.get(key);
    if (!cur || ctx.divisionOrder.get(id)! < ctx.divisionOrder.get(cur)!) best.set(key, id);
  }
  return [...best.values()];
}

/** Full order of a group of teams tied on win %. */
function breakTie(group: string[], procName: string, ctx: Ctx, start = 1): PlacedTeam[] {
  if (group.length === 1) return [{ teamId: group[0] }];
  const proc = ctx.rules.tiebreakers.procedures[procName];

  if (proc.multiTeam.advance === "topOnly") {
    const out: PlacedTeam[] = [];
    let rest = [...group];
    while (rest.length > 1) {
      const cands = proc.reduceToDivisionLeaders ? divisionLeaders(rest, ctx) : rest;
      const { best, label } =
        cands.length === 1
          ? { best: cands[0], label: "Division tiebreaker" }
          : pickBest(cands, proc, cands.length === 2 ? "twoTeam" : "multiTeam", 1, ctx);
      out.push({ teamId: best, decidedBy: label });
      rest = rest.filter((id) => id !== best);
    }
    out.push({ teamId: rest[0] });
    return out;
  }

  // "partitions": a step ranks every team it separates; teams still level start over.
  const steps = group.length === 2 ? proc.twoTeam.steps : multiSteps(proc);
  for (let i = start - 1; i < steps.length; i++) {
    const sc = scoreStep(steps[i], group, ctx);
    if (!sc) continue;
    const ts = tiers(group, (id) => sc.get(id)!);
    if (ts.length === 1) continue;
    const out: PlacedTeam[] = [];
    ts.forEach((tier, k) => {
      const placed = tier.length === 1 ? [{ teamId: tier[0] }] : breakTie(tier, procName, ctx);
      if (k < ts.length - 1) placed[placed.length - 1] = { ...placed[placed.length - 1], decidedBy: steps[i].label };
      out.push(...placed);
    });
    return out;
  }
  return [...group].sort().map((teamId) => ({ teamId, decidedBy: "Unbroken tie (no deciding step)" }));
}

/** Order teams by win %, breaking ties with the named procedure. */
function rankGroup(ids: string[], procName: string, ctx: Ctx): PlacedTeam[] {
  return tiers(ids, (id) => ctx.rows[id].winPct).flatMap((tier) => breakTie(tier, procName, ctx));
}

function procedureFor(rules: LeagueRules, scope: "sameDivision" | "differentDivisions"): string {
  const entries = Object.entries(rules.tiebreakers.procedures);
  const hit = entries.find(([, p]) => p.appliesTo === scope) ?? entries.find(([, p]) => p.appliesTo === "any");
  if (!hit) throw new Error(`rules have no tiebreak procedure for ${scope} ties`);
  return hit[0];
}

// ---------------------------------------------------------------------------

export function computeStandings(
  rules: LeagueRules,
  teamList: EngineTeam[],
  gameList: EngineGame[],
  picks: EnginePick[] = [],
): StandingsResult {
  const tieValue = rules.standings.tieValue ?? 0.5;
  const counted = new Set(rules.standings.countedGameKinds);
  const teams = new Map(teamList.map((t) => [t.id, t]));
  const games = new Map(teamList.map((t) => [t.id, [] as TeamGame[]]));
  const ignoredPicks: StandingsResult["ignoredPicks"] = [];

  const byId = new Map(gameList.map((g) => [g.gameId, g]));
  const pickFor = new Map<string, string | null>();
  for (const p of picks) {
    const g = byId.get(p.gameId);
    if (!g) ignoredPicks.push({ gameId: p.gameId, reason: "unknown game" });
    else if (g.final) ignoredPicks.push({ gameId: p.gameId, reason: "game is already final" });
    else if (p.winnerTeamId === null && rules.standings.tieValue === null)
      ignoredPicks.push({ gameId: p.gameId, reason: "this league has no ties" });
    else if (p.winnerTeamId !== null && p.winnerTeamId !== g.homeTeamId && p.winnerTeamId !== g.awayTeamId)
      ignoredPicks.push({ gameId: p.gameId, reason: "winner is not in this game" });
    else pickFor.set(p.gameId, p.winnerTeamId);
  }

  for (const g of gameList) {
    if (!counted.has(g.kind)) continue;
    let homeOut: 1 | 0 | -1;
    let scored = false;
    if (g.final && g.homeScore !== undefined && g.awayScore !== undefined) {
      homeOut = g.homeScore > g.awayScore ? 1 : g.homeScore < g.awayScore ? -1 : 0;
      scored = true;
    } else if (pickFor.has(g.gameId)) {
      const w = pickFor.get(g.gameId);
      homeOut = w === null ? 0 : w === g.homeTeamId ? 1 : -1;
    } else continue; // not played and not picked: doesn't count
    const awayOut = (-homeOut || 0) as 1 | 0 | -1;
    games.get(g.homeTeamId)?.push({ opp: g.awayTeamId, out: homeOut, ...(scored ? { pf: g.homeScore, pa: g.awayScore } : {}) });
    games.get(g.awayTeamId)?.push({ opp: g.homeTeamId, out: awayOut, ...(scored ? { pf: g.awayScore, pa: g.homeScore } : {}) });
  }

  // Records first (SOV/SOS need every team's overall record).
  const rows: Record<string, TeamRow> = {};
  for (const t of teamList) {
    const list = games.get(t.id)!;
    const overall = recOf(list);
    rows[t.id] = {
      teamId: t.id,
      conference: t.conference,
      division: t.division,
      overall,
      divisionRec: recOf(list.filter((g) => teams.get(g.opp)!.conference === t.conference && teams.get(g.opp)!.division === t.division)),
      conferenceRec: recOf(list.filter((g) => teams.get(g.opp)!.conference === t.conference)),
      pointsFor: list.reduce((s, g) => s + (g.pf ?? 0), 0),
      pointsAgainst: list.reduce((s, g) => s + (g.pa ?? 0), 0),
      winPct: pct(overall, tieValue) ?? 0,
      strengthOfVictory: 0,
      strengthOfSchedule: 0,
    };
  }
  for (const t of teamList) {
    const list = games.get(t.id)!;
    rows[t.id].strengthOfVictory = pct(sumRecs(list.filter((g) => g.out === 1).map((g) => rows[g.opp].overall)), tieValue) ?? 0;
    rows[t.id].strengthOfSchedule = pct(sumRecs(list.map((g) => rows[g.opp].overall)), tieValue) ?? 0;
  }

  const ctx: Ctx = { rules, tieValue, teams, games, rows, divisionOrder: new Map(), divisionWinners: new Set() };

  // Division ties are broken first; their order is reused (NFL wild card).
  const divProc = procedureFor(rules, "sameDivision");
  const divisions: StandingsResult["divisions"] = [];
  for (const conf of rules.structure.conferences)
    for (const division of conf.divisions) {
      const ids = teamList.filter((t) => t.conference === conf.id && t.division === division).map((t) => t.id);
      if (!ids.length) continue;
      const order = rankGroup(ids, divProc, ctx);
      order.forEach((p, i) => ctx.divisionOrder.set(p.teamId, i));
      ctx.divisionWinners.add(order[0].teamId);
      divisions.push({ conference: conf.id, division, order });
    }

  // Conference seeding, pass by pass as listed in the rules.
  const { postseason } = rules;
  const tierFor = (seed: number) => postseason.tiers.find((t) => seed >= t.seeds[0] && seed <= t.seeds[1])?.label ?? null;
  const conferences: StandingsResult["conferences"] = rules.structure.conferences.map((conf) => {
    const confIds = teamList.filter((t) => t.conference === conf.id).map((t) => t.id);
    const order: PlacedTeam[] = [];
    for (const pass of rules.tiebreakers.seedingOrder) {
      const ids = confIds.filter((id) =>
        pass.seeds === "all" ? true : pass.seeds === "divisionWinners" ? ctx.divisionWinners.has(id) : !ctx.divisionWinners.has(id),
      );
      order.push(...rankGroup(ids, pass.procedure, ctx));
    }
    return {
      conference: conf.id,
      order: order.map<SeededTeam>((p, i) => ({
        ...p,
        seed: i + 1,
        divisionWinner: ctx.divisionWinners.has(p.teamId),
        tier: tierFor(i + 1),
      })),
    };
  });

  return { teams: rows, divisions, conferences, ignoredPicks };
}
