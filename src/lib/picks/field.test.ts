import { describe, expect, it } from "vitest";
import type { Bracket, BracketGame, BracketTeam, ConferenceBracket, Round } from "../nfl/bracket";
import type { NbaBracket, NbaConference, NbaSeries } from "../nba/bracket";
import { nbaField, nbaResults, nflField, nflResults } from "./field";

const t = (conference: "AFC" | "NFC", seed: number): BracketTeam => ({
  id: `${conference}${seed}`, abbr: `${conference}${seed}`, name: "", fullName: `${conference} ${seed}`, conference, seed, record: null, color: null, logo: null,
});
const g = (c: "AFC" | "NFC", round: Round, away: number, home: number, winner: number | null = null): BracketGame => ({
  id: `${c}${away}${home}`, round, away: t(c, away), home: t(c, home), awayScore: null, homeScore: null,
  status: winner ? "final" : "scheduled", overtime: false, winnerId: winner ? `${c}${winner}` : null, kickoff: null, date: null,
});
const conf = (c: "AFC" | "NFC"): ConferenceBracket => ({
  byes: [t(c, 1)], WC: [g(c, "WC", 7, 2, 7), g(c, "WC", 6, 3), g(c, "WC", 5, 4)], DIV: [], CONF: [],
});
const nfl: Bracket = { season: 2026, AFC: conf("AFC"), NFC: conf("NFC"), superBowl: null, champion: null, complete: false };

const series = (top: number, bottom: number | null, winner: number | null = null): NbaSeries => {
  const side = (id: number | null) => ({
    team: id === null ? null : { id, abbr: "OKC", fullName: `T${id}`, seed: (id % 10) + 1, record: null, logo: { light: "", dark: "" } },
    wins: 0,
  });
  return { id: "", top: side(top), bottom: side(bottom), winnerId: winner, played: 0, nextGame: null };
};
const nbaConf = (base: number, last: number | null = base + 7): NbaConference => ({
  R1: [series(base, base + 1, base), series(base + 2, base + 3), series(base + 4, base + 5), series(base + 6, last)],
  R2: [series(base, null), null],
  CF: null,
});
const nba = (last?: number | null): NbaBracket => ({ season: 2026, west: nbaConf(10), east: nbaConf(20, last), finals: null, champion: null });

describe("nflField", () => {
  it("reads the byes and the wild card games", () => {
    const f = nflField(nfl)!;
    expect(f.byes).toEqual({ l: "AFC1", r: "NFC1" });
    expect(f.first["nfc-wc-3v6"]).toEqual(["NFC6", "NFC3"]);
    expect(Object.keys(f.teams)).toHaveLength(14);
  });

  it("is null while a team or game is missing", () => {
    expect(nflField({ ...nfl, AFC: { ...nfl.AFC, byes: [] } })).toBeNull();
    expect(nflField({ ...nfl, NFC: { ...nfl.NFC, WC: nfl.NFC.WC.slice(1) } })).toBeNull();
  });
});

describe("nbaField", () => {
  it("reads the first round with text ids", () => {
    const f = nbaField(nba())!;
    expect(f.first["west-r1-0"]).toEqual(["10", "11"]);
    expect(f.first["east-r1-3"]).toEqual(["26", "27"]);
    expect(Object.keys(f.teams)).toHaveLength(16);
  });

  it("is null until the play-in is over", () => {
    expect(nbaField(nba(null))).toBeNull();
  });
});

describe("results", () => {
  it("lists winners per round and the teams that are out", () => {
    expect(nflResults(nfl)).toEqual({ won: [["AFC7", "NFC7"], [], [], []], out: ["AFC2", "NFC2"] });
    expect(nbaResults(nba())).toEqual({ won: [["10", "20"], [], [], []], out: ["11", "21"] });
  });
});
