import { describe, expect, it } from "vitest";
import { bracketState, pickSeason, type SeasonSummary } from "./seasons";

const s = (id: string, starts: string, ends: string): SeasonSummary => ({
  id,
  sport: "nba",
  label: id,
  starts_at: starts,
  ends_at: ends,
});

// Newest first, as getSeasons returns them.
const seasons = [
  s("future", "2027-09-01", "2028-02-01"),
  s("nba-2026", "2026-10-20", "2027-06-20"),
  s("nfl-2026", "2026-09-10", "2027-02-10"),
  s("old", "2025-10-20", "2026-06-20"),
];
const now = new Date("2026-12-16");

describe("pickSeason", () => {
  it("uses the requested season when it exists", () => {
    expect(pickSeason(seasons, "old", now)?.id).toBe("old");
  });

  it("falls back to the newest running season", () => {
    expect(pickSeason(seasons, "nope", now)?.id).toBe("nba-2026");
    expect(pickSeason(seasons, undefined, now)?.id).toBe("nba-2026");
  });

  it("falls back to the newest season when none is running", () => {
    expect(pickSeason(seasons, null, new Date("2027-07-01"))?.id).toBe("future");
  });

  it("returns null with no seasons", () => {
    expect(pickSeason([], "x", now)).toBeNull();
  });
});

describe("bracketState", () => {
  it("follows the lock time", () => {
    expect(bracketState(null, now)).toBe("notOpen");
    expect(bracketState("2026-12-17", now)).toBe("open");
    expect(bracketState("2026-12-16", now)).toBe("locked");
  });
});
