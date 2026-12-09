import { beforeAll, describe, expect, it } from "vitest";
import { loadLeagueRules } from "../rules/load";
import type { LeagueRules } from "../rules/types";
import { nflFixture } from "./fixture";
import { computeNflStandings } from "./standings";
import { teamsByAbbr, teamsById } from "./teams";
import type { Game } from "./types";

let rules: LeagueRules;
beforeAll(async () => {
  rules = await loadLeagueRules("nfl");
});

const { games, referenceStandings } = nflFixture;
const abbr = (id: string) => teamsById.get(id)!.abbr;
const id = (a: string) => teamsByAbbr.get(a)!.id;
const remaining = games.filter((g) => g.status !== "FINAL");

describe("NFL fixture (2026, final through week 13)", () => {
  it("has a full season", () => {
    expect(games).toHaveLength(272);
    expect(games.filter((g) => g.status === "FINAL")).toHaveLength(193);
  });

  it("computes the same records and points as the official standings", () => {
    const s = computeNflStandings(rules, games);
    for (const e of referenceStandings) {
      const r = s.teams[e.teamId];
      expect({ team: e.abbr, ...r.overall, pf: r.pointsFor, pa: r.pointsAgainst }).toEqual({
        team: e.abbr, wins: e.wins, losses: e.losses, ties: e.ties, pf: e.pointsFor, pa: e.pointsAgainst,
      });
      // Records are written "W-L" or "W-L-T".
      const parse = (s: string) => {
        const [wins, losses, ties = 0] = s.split("-").map(Number);
        return { wins, losses, ties };
      };
      expect({ team: e.abbr, ...r.divisionRec }).toEqual({ team: e.abbr, ...parse(e.divisionRecord) });
      expect({ team: e.abbr, ...r.conferenceRec }).toEqual({ team: e.abbr, ...parse(e.conferenceRecord) });
    }
  });

  it.each(["AFC", "NFC"])("matches the official %s playoff seeds 1–7", (conf) => {
    const s = computeNflStandings(rules, games);
    const ours = s.conferences.find((c) => c.conference === conf)!.order.slice(0, 7).map((t) => abbr(t.teamId));
    const official = referenceStandings.filter((e) => e.conference === conf).sort((a, b) => a.playoffSeed - b.playoffSeed).slice(0, 7).map((e) => e.abbr);
    expect(ours).toEqual(official);
  });

  it.each(["AFC", "NFC"])("matches the official full %s order (seeds 1–16)", (conf) => {
    const s = computeNflStandings(rules, games);
    const ours = s.conferences.find((c) => c.conference === conf)!.order.map((t) => abbr(t.teamId));
    const official = referenceStandings.filter((e) => e.conference === conf).sort((a, b) => a.playoffSeed - b.playoffSeed).map((e) => e.abbr);
    expect(ours).toEqual(official);
  });

  it("puts every division winner in seeds 1–4", () => {
    const s = computeNflStandings(rules, games);
    for (const c of s.conferences) {
      expect(c.order.slice(0, 4).every((t) => t.divisionWinner)).toBe(true);
      expect(c.order.slice(4).some((t) => t.divisionWinner)).toBe(false);
    }
  });
});

describe("picks", () => {
  const game = remaining[0];

  it("counts unpicked games as not played", () => {
    const s = computeNflStandings(rules, games);
    const r = s.teams[game.homeTeamId].overall;
    expect(r.wins + r.losses + r.ties).toBe(games.filter((g) => g.status === "FINAL" && (g.homeTeamId === game.homeTeamId || g.awayTeamId === game.homeTeamId)).length);
  });

  it("applies a win, a loss and a tie", () => {
    const base = computeNflStandings(rules, games).teams;
    const win = computeNflStandings(rules, games, [{ gameId: game.gameId, winnerTeamId: game.homeTeamId }]).teams;
    expect(win[game.homeTeamId].overall.wins).toBe(base[game.homeTeamId].overall.wins + 1);
    expect(win[game.awayTeamId].overall.losses).toBe(base[game.awayTeamId].overall.losses + 1);
    // Picks have no score: points don't move.
    expect(win[game.homeTeamId].pointsFor).toBe(base[game.homeTeamId].pointsFor);

    const tie = computeNflStandings(rules, games, [{ gameId: game.gameId, winnerTeamId: null }]).teams;
    expect(tie[game.homeTeamId].overall.ties).toBe(base[game.homeTeamId].overall.ties + 1);
    expect(tie[game.awayTeamId].overall.ties).toBe(base[game.awayTeamId].overall.ties + 1);
  });

  it("ignores picks for final, unknown or wrong-team games", () => {
    const final = games.find((g) => g.status === "FINAL")!;
    const s = computeNflStandings(rules, games, [
      { gameId: final.gameId, winnerTeamId: final.homeTeamId },
      { gameId: "nope", winnerTeamId: null },
      { gameId: game.gameId, winnerTeamId: id(abbr(game.homeTeamId) === "KC" ? "BUF" : "KC") },
    ]);
    expect(s.ignoredPicks.map((p) => p.reason)).toEqual(["game is already final", "unknown game", "winner is not in this game"]);
  });

  it("picking a team to win out can only raise its win %", () => {
    const team = id("NE");
    const picks = remaining
      .filter((g) => g.homeTeamId === team || g.awayTeamId === team)
      .map((g) => ({ gameId: g.gameId, winnerTeamId: team }));
    const s = computeNflStandings(rules, games, picks);
    expect(s.teams[team].overall.losses).toBe(computeNflStandings(rules, games).teams[team].overall.losses);
    expect(s.teams[team].winPct).toBeGreaterThan(computeNflStandings(rules, games).teams[team].winPct);
  });
});

// Small hand-built cases for specific tiebreak paths.
describe("tiebreakers", () => {
  const AFC_EAST = ["BUF", "MIA", "NE", "NYJ"];
  let n = 0;
  const g = (home: string, away: string, hs: number, as: number): Game => ({
    gameId: `t${n++}`, season: 2026, seasonType: "REG", week: 1, gameTime: "2026-09-13T17:00:00.000Z",
    homeTeamId: id(home), awayTeamId: id(away), status: "FINAL", homeScore: hs, awayScore: as,
  });
  const divOrder = (s: ReturnType<typeof computeNflStandings>, div: string) =>
    s.divisions.find((d) => d.conference === "AFC" && d.division === div)!.order;

  it("two-team division tie: head-to-head decides", () => {
    // BUF and MIA both 1-1; MIA beat BUF.
    const s = computeNflStandings(rules, [g("MIA", "BUF", 20, 10), g("BUF", "NE", 30, 0), g("NYJ", "MIA", 24, 3)]);
    const order = divOrder(s, "East");
    const mia = order.findIndex((t) => abbr(t.teamId) === "MIA");
    const buf = order.findIndex((t) => abbr(t.teamId) === "BUF");
    expect(mia).toBeLessThan(buf);
    expect(order[mia].decidedBy).toBe("Head-to-head");
  });

  it("two-team tie with split head-to-head falls through to division record", () => {
    // BUF & MIA split, both 2-1 overall; BUF 2-1 in division vs MIA 1-1 + non-division win.
    const s = computeNflStandings(rules, [
      g("MIA", "BUF", 20, 10), g("BUF", "MIA", 20, 10),
      g("BUF", "NYJ", 17, 3), g("MIA", "KC", 27, 24),
    ]);
    const order = divOrder(s, "East");
    expect(abbr(order[0].teamId)).toBe("BUF");
    expect(order[0].decidedBy).toBe("Division record");
  });

  it("ties count as half a win", () => {
    const s = computeNflStandings(rules, [g("BUF", "MIA", 10, 10), g("NE", "NYJ", 7, 3)]);
    expect(s.teams[id("BUF")].winPct).toBe(0.5);
    expect(divOrder(s, "East").map((t) => abbr(t.teamId))[0]).toBe("NE");
  });

  it("wild card: teams from the same division are reduced to the division leader first", () => {
    // Everyone in AFC East plays nobody → all 0-0; division order decides who represents it.
    const s = computeNflStandings(rules, []);
    const afc = s.conferences.find((c) => c.conference === "AFC")!.order;
    const east = divOrder(s, "East").map((t) => t.teamId);
    const eastInWc = afc.filter((t) => !t.divisionWinner && AFC_EAST.includes(abbr(t.teamId))).map((t) => t.teamId);
    expect(eastInWc).toEqual(east.slice(1));
  });

  it("follows the rules JSON: removing head-to-head changes the deciding step", () => {
    const edited: LeagueRules = structuredClone(rules);
    const two = edited.tiebreakers.procedures.division.twoTeam.steps;
    two.splice(two.findIndex((s) => s.label === "Head-to-head"), 1);
    const s = computeNflStandings(edited, [g("MIA", "BUF", 20, 10), g("BUF", "NE", 30, 0), g("NYJ", "MIA", 24, 3)]);
    const top2 = divOrder(s, "East").filter((t) => ["MIA", "BUF"].includes(abbr(t.teamId)));
    expect(top2[0].decidedBy).not.toBe("Head-to-head");
  });
});
