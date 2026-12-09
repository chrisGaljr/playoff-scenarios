import { beforeAll, describe, expect, it } from "vitest";
import { loadLeagueRules } from "../rules/load";
import type { LeagueRules } from "../rules/types";
import type { Goal } from "../standings/goals";
import { nflFixture } from "./fixture";
import { computeNflStandings, findNflScenario } from "./standings";
import { teamsByAbbr } from "./teams";

let rules: LeagueRules;
beforeAll(async () => {
  rules = await loadLeagueRules("nfl");
});

const { games, referenceStandings } = nflFixture;
const id = (a: string) => teamsByAbbr.get(a)!.id;
const goal = (abbr: string, want: Goal["want"]): Goal => ({ teamId: id(abbr), want });

/** Re-checks a "possible" answer with the standings engine. */
function holds(picks: { gameId: string; winnerTeamId: string | null }[], goals: Goal[]) {
  const s = computeNflStandings(rules, games, picks);
  const seedOf = new Map(s.conferences.flatMap((c) => c.order.map((t) => [t.teamId, t.seed] as const)));
  return goals.every((g) => (g.want === "make" ? seedOf.get(g.teamId)! <= 7 : seedOf.get(g.teamId)! > 7));
}

describe("findNflScenario", () => {
  it.each([
    [[goal("LAR", "make")]],
    [[goal("GB", "make"), goal("DET", "miss")]],
    [[goal("LAR", "make"), goal("SEA", "make"), goal("KC", "miss")]],
  ])("finds a scenario that really satisfies %j", async (goals) => {
    const r = await findNflScenario(rules, games, [], goals, { budget: 3000 });
    expect(r.status).toBe("possible");
    if (r.status === "possible") {
      expect(holds(r.picks, goals)).toBe(true);
      expect(r.picks).toHaveLength(games.filter((g) => g.status !== "FINAL").length);
    }
  });

  it("keeps the user's picks", async () => {
    const lar = id("LAR");
    const fixed = games
      .filter((g) => g.status !== "FINAL" && (g.homeTeamId === lar || g.awayTeamId === lar))
      .slice(0, 2)
      .map((g) => ({ gameId: g.gameId, winnerTeamId: g.homeTeamId === lar ? g.awayTeamId : g.homeTeamId }));
    const r = await findNflScenario(rules, games, fixed, [goal("LAR", "make")], { budget: 3000 });
    expect(r.status).toBe("possible");
    if (r.status === "possible") for (const p of fixed) expect(r.picks).toContainEqual(p);
  });

  it("rejects contradictory conditions", async () => {
    const r = await findNflScenario(rules, games, [], [goal("LAR", "make"), goal("LAR", "miss")]);
    expect(r.status).toBe("impossible");
  });

  it("never claims a scenario for eliminated teams", async () => {
    for (const e of referenceStandings.filter((x) => x.clincher === "e")) {
      const r = await findNflScenario(rules, games, [], [{ teamId: e.teamId, want: "make" }], { budget: 300 });
      expect({ team: e.abbr, status: r.status }).not.toEqual({ team: e.abbr, status: "possible" });
    }
  });

  it("answers 'Not possible' straight away when told who is eliminated or clinched", async () => {
    const eliminated = referenceStandings.filter((x) => x.clincher === "e").map((x) => x.teamId);
    for (const teamId of eliminated) {
      const r = await findNflScenario(rules, games, [], [{ teamId, want: "make" }], { eliminated, budget: 300 });
      expect(r).toMatchObject({ status: "impossible", teamId });
      if (r.status === "impossible") expect(r.reason).toMatch(/eliminated/);
    }
    const r = await findNflScenario(rules, games, [], [goal("SF", "miss")], { clinched: [id("SF")], budget: 300 });
    expect(r).toMatchObject({ status: "impossible", teamId: id("SF") });
    // Markers only block the matching condition: an eliminated team can still be asked to miss.
    const miss = await findNflScenario(rules, games, [], [{ teamId: eliminated[0], want: "miss" }], { eliminated, budget: 300 });
    expect(miss.status).toBe("possible");
  });

  it("knows someone must win each division", async () => {
    // ARI is eliminated, so one of SF / SEA / LAR wins the NFC West.
    const r = await findNflScenario(rules, games, [], [goal("SF", "miss"), goal("SEA", "miss"), goal("LAR", "miss")], { budget: 100 });
    expect(r.status).toBe("impossible");
    // Dropping one of them makes it possible again.
    const ok = await findNflScenario(rules, games, [], [goal("SEA", "miss"), goal("LAR", "miss")], { budget: 3000 });
    expect(ok.status).toBe("possible");
  });

  it("proves clear-cut cases impossible", async () => {
    // Make Tennessee lose out, then ask for them to make it: the record bound settles it.
    const ten = id("TEN");
    const loseOut = games
      .filter((g) => g.status !== "FINAL" && (g.homeTeamId === ten || g.awayTeamId === ten))
      .map((g) => ({ gameId: g.gameId, winnerTeamId: g.homeTeamId === ten ? g.awayTeamId : g.homeTeamId }));
    const r = await findNflScenario(rules, games, loseOut, [goal("TEN", "make")], { budget: 100 });
    expect(r.status).toBe("impossible");
  });
});
