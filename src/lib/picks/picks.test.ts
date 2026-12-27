import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cleanPicks, markOf, matchups, pickNumber, pickWinner, progress, samePicks, slotsOf,
  type Field, type Picks, type PickTeam,
} from "./picks";

/** Team ids are "a1" … "a7" (AFC) and "n1" … "n7" (NFC), or "w1" … / "e1" … for the NBA. */
const team = (id: string): PickTeam => ({ id, abbr: id, name: id, seed: Number(id.slice(1)), record: null, color: null, logo: null });
const teamsOf = (prefixes: string[], n: number) =>
  Object.fromEntries(prefixes.flatMap((p) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`)).map((id) => [id, team(id)]));

const nfl: Field = {
  sport: "nfl",
  season: 2025,
  teams: teamsOf(["a", "n"], 7),
  first: {
    "afc-wc-4v5": ["a5", "a4"], "afc-wc-3v6": ["a6", "a3"], "afc-wc-2v7": ["a7", "a2"],
    "nfc-wc-4v5": ["n5", "n4"], "nfc-wc-3v6": ["n6", "n3"], "nfc-wc-2v7": ["n7", "n2"],
  },
  byes: { l: "a1", r: "n1" },
};
const pairs = [[1, 8], [4, 5], [3, 6], [2, 7]];
const nba: Field = {
  sport: "nba",
  season: 2025,
  teams: teamsOf(["w", "e"], 8),
  first: Object.fromEntries(
    [["west", "w"], ["east", "e"]].flatMap(([c, p]) => pairs.map(([a, b], i) => [`${c}-r1-${i}`, [`${p}${a}`, `${p}${b}`]])),
  ),
  byes: null,
};

/** Fills every slot with the better seed, then a number. */
function chalk(field: Field, number: number): Picks {
  let picks: Picks = {};
  for (const { id } of slotsOf(field.sport)) {
    const [a, b] = matchups(field, picks)[id] as [string, string];
    picks = pickWinner(field, picks, id, field.teams[a].seed <= field.teams[b].seed ? a : b);
    picks = pickNumber(picks, id, number);
  }
  return picks;
}

describe("NFL", () => {
  it("has 13 games and starts with only the wild card round known", () => {
    expect(slotsOf("nfl")).toHaveLength(13);
    const m = matchups(nfl, {});
    expect(m["afc-wc-2v7"]).toEqual(["a7", "a2"]);
    expect(m["afc-div-0"]).toEqual([null, "a1"]);
    expect(m["afc-div-1"]).toEqual([null, null]);
    expect(m.sb).toEqual([null, null]);
  });

  it("reseeds: the 1 seed plays the lowest seed left", () => {
    let p = pickWinner(nfl, {}, "afc-wc-4v5", "a5");
    p = pickWinner(nfl, p, "afc-wc-3v6", "a3");
    expect(matchups(nfl, p)["afc-div-0"]).toEqual([null, "a1"]);
    p = pickWinner(nfl, p, "afc-wc-2v7", "a7");
    expect(matchups(nfl, p)["afc-div-0"]).toEqual(["a7", "a1"]);
    expect(matchups(nfl, p)["afc-div-1"]).toEqual(["a5", "a3"]);
  });

  it("doesn't take a pick before both teams are known, or for a team that isn't playing", () => {
    expect(pickWinner(nfl, {}, "afc-div-0", "a1")).toEqual({});
    expect(pickWinner(nfl, {}, "afc-wc-2v7", "a3")).toEqual({});
    expect(pickWinner(nfl, {}, "nope", "a3")).toEqual({});
  });

  it("clears only the conflict when a swap makes two picked winners meet", () => {
    // 1 beats 4 and 2 beats 3; then the 7 seed replaces the 2 seed and has to play the 1 seed.
    const p = pickWinner(nfl, chalk(nfl, 7), "afc-wc-2v7", "a7");
    expect(matchups(nfl, p)["afc-div-0"]).toEqual(["a7", "a1"]);
    for (const slot of ["afc-div-0", "afc-div-1", "afc-conf", "sb"]) expect(p[slot]).toBeUndefined();
    // The other conference is untouched.
    expect(p["nfc-conf"]).toEqual({ winner: "n1", number: 7 });
  });

  it("swaps the new team in where reseeding allows it, and keeps numbers of unchanged games", () => {
    let p = chalk(nfl, 7);
    p = pickWinner(nfl, p, "afc-div-1", "a3");
    p = pickNumber(p, "afc-div-1", 3);
    p = pickWinner(nfl, p, "afc-conf", "a3");
    p = pickWinner(nfl, p, "sb", "a3");
    // 6 for 3: now 1 v 6 and 2 v 4, so 1 and 6 clash.
    const clash = pickWinner(nfl, p, "afc-wc-3v6", "a6");
    expect(clash["afc-div-0"]).toBeUndefined();
    // 5 for 4 leaves 2 v 3 alone and changes the 1 seed's opponent.
    const q = pickWinner(nfl, p, "afc-wc-4v5", "a5");
    expect(q["afc-wc-4v5"]).toEqual({ winner: "a5", number: null });
    expect(q["afc-div-0"]).toEqual({ winner: "a1", number: null });
    expect(q["afc-div-1"]).toEqual({ winner: "a3", number: 3 });
    expect(q["afc-conf"]?.winner).toBe("a3");
    expect(q.sb?.winner).toBe("a3");
  });

  it("follows a winner that moves to the other divisional game", () => {
    // 4, 3 and 2 go through; 4 upsets 1 and 2 beats 3. Then 7 replaces 2: 1 v 7 and 3 v 4.
    let p = pickWinner(nfl, chalk(nfl, 7), "afc-div-0", "a4");
    p = pickWinner(nfl, p, "afc-wc-2v7", "a7");
    expect(p["afc-div-0"]).toEqual({ winner: "a7", number: null });
    expect(p["afc-div-1"]).toEqual({ winner: "a4", number: null });
    expect(progress("nfl", p).complete).toBe(false);
  });
});

describe("NBA", () => {
  it("has 15 series that feed each other in order", () => {
    expect(slotsOf("nba")).toHaveLength(15);
    const m = matchups(nba, chalk(nba, 5));
    expect(m["west-r2-0"]).toEqual(["w1", "w4"]);
    expect(m["west-r2-1"]).toEqual(["w3", "w2"]);
    expect(m["east-cf"]).toEqual(["e1", "e2"]);
    expect(m.finals).toEqual(["w1", "e1"]);
  });

  it("swaps the new team in all the way and clears the numbers of its series only", () => {
    const p = pickWinner(nba, chalk(nba, 5), "west-r1-0", "w8");
    for (const slot of ["west-r1-0", "west-r2-0", "west-cf"]) expect(p[slot]).toEqual({ winner: "w8", number: null });
    expect(p["west-r2-1"]).toEqual({ winner: "w2", number: 5 });
    expect(p.finals.number).toBeNull();
  });
});

describe("cleanPicks", () => {
  it("keeps a valid bracket as it is, through JSON too", () => {
    for (const p of [chalk(nfl, 10), chalk(nba, 6)]) {
      const field = p.sb ? nfl : nba;
      expect(samePicks(cleanPicks(field, JSON.parse(JSON.stringify(p))), p)).toBe(true);
      expect(progress(field.sport, p).complete).toBe(true);
    }
  });

  it("drops impossible winners and everything that depends on them", () => {
    const p = cleanPicks(nba, { ...chalk(nba, 5), "west-r1-0": { winner: "e1", number: 5 } });
    expect(p["west-r1-0"]).toBeUndefined();
    expect(p["west-r2-0"]).toBeUndefined();
    expect(p.finals).toBeUndefined();
    expect(p["east-cf"]?.winner).toBe("e1");
  });

  it("drops bad numbers, unknown slots and junk", () => {
    const n = (number: unknown) => cleanPicks(nba, { "west-r1-0": { winner: "w1", number } })["west-r1-0"].number;
    expect([4, 7, 3, 8, 4.5, "5", null].map(n)).toEqual([4, 7, null, null, null, null, null]);
    expect(cleanPicks(nfl, { "afc-wc-2v7": { winner: "a2", number: 0 } })["afc-wc-2v7"].number).toBeNull();
    for (const junk of [null, undefined, "x", 3, [], { __proto__: null, x: 1 }, { "west-r1-0": null }]) {
      expect(cleanPicks(nba, junk)).toEqual({});
    }
  });
});

describe("markOf", () => {
  it("is about the team getting through the round", () => {
    const results = { won: [["a2"], [], [], []], out: ["a7"] };
    expect(markOf(results, 0, "a2")).toBe("right");
    expect(markOf(results, 1, "a2")).toBeNull();
    expect(markOf(results, 0, "a7")).toBe("wrong");
    expect(markOf(results, 3, "a7")).toBe("wrong");
  });
});

describe("the database's slot list", () => {
  it("matches slotsOf", () => {
    const sql = readFileSync("supabase/migrations/20261227010000_check_bracket_picks.sql", "utf8");
    for (const sport of ["nfl", "nba"] as const) {
      const list = new RegExp(`when '${sport}' then array\\[([^\\]]*)\\]`).exec(sql)![1];
      expect([...list.matchAll(/'([^']+)'/g)].map((m) => m[1])).toEqual(slotsOf(sport).map((s) => s.id));
    }
  });
});
