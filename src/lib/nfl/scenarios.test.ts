import { beforeAll, describe, expect, it } from "vitest";
import { loadLeagueRules } from "../rules/load";
import type { LeagueRules } from "../rules/types";
import { nflFixture } from "./fixture";
import { analyzeNflTeam, computeNflStandings } from "./standings";
import { teamsByAbbr } from "./teams";

let rules: LeagueRules;
beforeAll(async () => {
  rules = await loadLeagueRules("nfl");
});

const { games, referenceStandings } = nflFixture;
const id = (a: string) => teamsByAbbr.get(a)!.id;
const seedOf = (picks: { gameId: string; winnerTeamId: string | null }[], teamId: string) =>
  computeNflStandings(rules, games, picks).conferences.flatMap((c) => c.order).find((t) => t.teamId === teamId)!.seed;

describe("analyzeNflTeam", () => {
  it("finds a path for the Rams that really gets them in", async () => {
    const lar = id("LAR");
    const o = await analyzeNflTeam(rules, games, [], lar, { sims: 400 });
    expect(o.playoffPct).toBeGreaterThan(0);
    expect(o.path).not.toBeNull();
    expect(seedOf(o.path!.picks, lar)).toBeLessThanOrEqual(7);
    expect(o.path!.seed).toBe(seedOf(o.path!.picks, lar));
    // Every "required" result really is required.
    for (const r of o.path!.required) {
      const g = games.find((x) => x.gameId === r.gameId)!;
      const other = r.winnerTeamId === g.homeTeamId ? g.awayTeamId : g.homeTeamId;
      const flipped = o.path!.picks.map((p) => (p.gameId === r.gameId ? { ...p, winnerTeamId: other } : p));
      expect(seedOf(flipped, lar)).toBeGreaterThan(7);
    }
  });

  it("agrees with the official eliminations: 0% and no path", async () => {
    const eliminated = referenceStandings.filter((e) => e.clincher === "e");
    expect(eliminated.length).toBeGreaterThan(0);
    for (const e of eliminated) {
      const o = await analyzeNflTeam(rules, games, [], e.teamId, { sims: 200 });
      expect({ team: e.abbr, pct: o.playoffPct, path: o.path }).toEqual({ team: e.abbr, pct: 0, path: null });
    }
  });

  it("respects the user's picks", async () => {
    const lar = id("LAR");
    const larLosesOut = games
      .filter((g) => g.status !== "FINAL" && (g.homeTeamId === lar || g.awayTeamId === lar))
      .map((g) => ({ gameId: g.gameId, winnerTeamId: g.homeTeamId === lar ? g.awayTeamId : g.homeTeamId }));
    const free = await analyzeNflTeam(rules, games, [], lar, { sims: 300 });
    const losing = await analyzeNflTeam(rules, games, larLosesOut, lar, { sims: 300 });
    expect(losing.playoffPct).toBeLessThan(free.playoffPct);
    expect(losing.ifWinsOutPct).toBeNull(); // no open games left for LAR
    expect(losing.rooting.some((r) => larLosesOut.some((p) => p.gameId === r.gameId))).toBe(false);
  });

  it("is reproducible for the same seed", async () => {
    const a = await analyzeNflTeam(rules, games, [], id("SEA"), { sims: 200, seed: 7 });
    const b = await analyzeNflTeam(rules, games, [], id("SEA"), { sims: 200, seed: 7 });
    expect(a.playoffPct).toBe(b.playoffPct);
  });
});
