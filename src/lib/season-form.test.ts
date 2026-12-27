import { describe, expect, it } from "vitest";
import { blankSeason, parseNewSeason, parseSeason, randomSeasonId, readNewSeasonValues, readSeasonValues, seasonValues } from "./season-form";

const stored = {
  label: "NFL 2026",
  starts_at: "2026-09-01T00:00:00+00:00",
  ends_at: "2027-02-28T23:59:59+00:00",
  starting_bankroll: 500000,
  min_stake: 20,
  max_stake: 100000,
  bracket_locks_at: null,
};
const values = seasonValues(stored);

describe("season form", () => {
  it("saves an untouched season back unchanged", () => {
    expect(parseSeason(values)).toEqual({
      season: { ...stored, starts_at: "2026-09-01T00:00:00.000Z", ends_at: "2027-02-28T23:59:59.000Z" },
    });
  });

  it("reads times as UTC, with or without seconds", () => {
    expect(parseSeason({ ...values, bracketLocksAt: "2027-01-09T21:30" })).toMatchObject({
      season: { bracket_locks_at: "2027-01-09T21:30:00.000Z" },
    });
  });

  it.each([
    ["label", { label: "" }],
    ["label", { label: "x".repeat(61) }],
    ["dates", { startsAt: "" }],
    ["dates", { endsAt: "2027-02-31T00:00" }],
    ["dates", { bracketLocksAt: "soon" }],
    ["dateOrder", { endsAt: values.startsAt }],
    ["bankroll", { startingBankroll: "0" }],
    ["bankroll", { startingBankroll: "1.5" }],
    ["stakes", { minStake: "-5" }],
    ["stakes", { minStake: "200", maxStake: "100" }],
  ])("rejects a bad %s: %o", (error, change) => {
    expect(parseSeason({ ...values, ...change })).toEqual({ error });
  });

  it("trims text and treats missing fields as empty", () => {
    const form = new FormData();
    form.set("label", "  NBA  ");
    expect(readSeasonValues(form)).toMatchObject({ label: "NBA", startsAt: "" });
  });
});

describe("new season form", () => {
  const filled = { ...blankSeason, id: "nba-2027", sport: "nba", label: "NBA 2027-28", startsAt: "2027-10-01T00:00", endsAt: "2028-06-30T23:59" };

  it("accepts a season with the default amounts and no bracket", () => {
    expect(parseNewSeason(filled)).toEqual({
      season: {
        id: "nba-2027",
        sport: "nba",
        label: "NBA 2027-28",
        starts_at: "2027-10-01T00:00:00.000Z",
        ends_at: "2028-06-30T23:59:00.000Z",
        starting_bankroll: 500000,
        min_stake: 20,
        max_stake: 100000,
        bracket_locks_at: null,
      },
    });
  });

  it.each([
    ["id", { id: "" }],
    ["id", { id: "NBA 2027" }],
    ["id", { id: "nba-" }],
    ["id", { id: "a".repeat(41) }],
    ["sport", { sport: "" }],
    ["sport", { sport: "curling" }],
    ["dateOrder", { endsAt: "2027-01-01T00:00" }],
  ])("rejects a bad %s: %o", (error, change) => {
    expect(parseNewSeason({ ...filled, ...change })).toEqual({ error });
  });

  it.each([["nba", /^nba-[a-z0-9]{8}$/], ["", /^season-[a-z0-9]{8}$/]])("generates a valid id for sport %o", (sport, shape) => {
    const id = randomSeasonId(sport);
    expect(id).toMatch(shape);
    expect(parseNewSeason({ ...filled, id })).toMatchObject({ season: { id } });
    expect(randomSeasonId(sport)).not.toBe(id);
  });

  it("reads the id and sport from the form", () => {
    const form = new FormData();
    form.set("id", " nfl-2027 ");
    form.set("sport", "nfl");
    expect(readNewSeasonValues(form)).toMatchObject({ id: "nfl-2027", sport: "nfl", label: "" });
  });
});
