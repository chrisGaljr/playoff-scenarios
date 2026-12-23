import { describe, expect, it } from "vitest";
import { potentialReturn, signed, splitBets } from "./bets";

describe("potentialReturn", () => {
  it("adds the profit to the stake, rounded down like the database", () => {
    expect(potentialReturn(150, 100)).toBe(250);
    expect(potentialReturn(-110, 100)).toBe(190);
    expect(potentialReturn(-100, 100)).toBe(200);
    expect(potentialReturn(105, 25)).toBe(51);
  });
});

describe("signed", () => {
  it("shows a plus on positive numbers only", () => {
    expect([150, -110, 3.5, 0].map(signed)).toEqual(["+150", "-110", "+3.5", "0"]);
  });
});

describe("splitBets", () => {
  it("puts the next game and the latest result first", () => {
    const bet = (id: string, status: "open" | "won" | "void", game_starts_at: string, settled_at: string | null) =>
      ({ id, status, game_starts_at, settled_at });
    const { open, settled } = splitBets([
      bet("later", "open", "2026-12-27T18:00:00Z", null),
      bet("old", "won", "2026-12-01T18:00:00Z", "2026-12-01T22:00:00Z"),
      bet("next", "open", "2026-12-24T18:00:00Z", null),
      bet("recent", "void", "2026-12-20T18:00:00Z", "2026-12-20T22:00:00Z"),
    ]);
    expect(open.map((b) => b.id)).toEqual(["next", "later"]);
    expect(settled.map((b) => b.id)).toEqual(["recent", "old"]);
  });
});
