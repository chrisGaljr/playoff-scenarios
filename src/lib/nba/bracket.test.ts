import { describe, expect, it } from "vitest";
import { buildNbaBracket, type RawNbaDoc, type RawNbaSeries } from "./bracket";

/** A series between team ids `high` and `low` (0 = not known yet), with wins. */
const series = (round: number, order: number, high: number, low: number, wins: [number, number], extra: Partial<RawNbaSeries> = {}): RawNbaSeries => ({
  seriesId: `r${round}-${order}`,
  roundNumber: round,
  displayOrderNumber: order,
  seriesWinner: wins[0] === 4 ? high : wins[1] === 4 ? low : 0,
  highSeedId: high, highSeedCity: high ? "City" : "", highSeedName: high ? `H${high}` : "", highSeedTricode: high ? `T${high}` : "",
  highSeedRank: high ? 1 : 0, highSeedSeriesWins: wins[0], highSeedRegSeasonWins: high ? 60 : 0, highSeedRegSeasonLosses: high ? 22 : 0,
  lowSeedId: low, lowSeedCity: low ? "City" : "", lowSeedName: low ? `L${low}` : "", lowSeedTricode: low ? `T${low}` : "",
  lowSeedRank: low ? 8 : 0, lowSeedSeriesWins: wins[1], lowSeedRegSeasonWins: low ? 45 : 0, lowSeedRegSeasonLosses: low ? 37 : 0,
  displayTopTeam: high,
  nextGameDateTimeUTC: "",
  ...extra,
});

const doc = (list: RawNbaSeries[]): RawNbaDoc => ({ league: "nba", season: 2025, bracket: { playoffBracketSeries: list } });
const build = (list: RawNbaSeries[]) => buildNbaBracket(doc(list))!;

describe("buildNbaBracket", () => {
  it("places series by display order, West first, whatever order they come in", () => {
    const b = build([
      ...[7, 4, 6, 5, 0, 3, 2, 1].map((o) => series(1, o, 10 + o, 20 + o, [4, 0])),
      ...[2, 3, 0, 1].map((o) => series(2, o, 10, 11, [4, 1])),
      series(3, 1, 10, 11, [4, 2]),
      series(3, 0, 10, 11, [4, 3]),
    ]);
    expect(b.west.R1.map((s) => s?.id)).toEqual(["r1-0", "r1-1", "r1-2", "r1-3"]);
    expect(b.east.R1.map((s) => s?.id)).toEqual(["r1-4", "r1-5", "r1-6", "r1-7"]);
    expect(b.west.R2.map((s) => s?.id)).toEqual(["r2-0", "r2-1"]);
    expect(b.east.R2.map((s) => s?.id)).toEqual(["r2-2", "r2-3"]);
    expect([b.west.CF?.id, b.east.CF?.id]).toEqual(["r3-0", "r3-1"]);
  });

  it("draws the display top team on top with its own wins", () => {
    const s = build([series(2, 1, 1, 2, [4, 2], { displayTopTeam: 2 })]).west.R2[1];
    expect(s?.top).toMatchObject({ team: { id: 2, seed: 8, record: "45-37" }, wins: 2 });
    expect(s?.bottom).toMatchObject({ team: { id: 1, seed: 1, record: "60-22" }, wins: 4 });
    expect(s).toMatchObject({ winnerId: 1, played: 6 });
  });

  it("names the champion, also when the lower seed wins", () => {
    const b = build([series(4, 0, 1, 2, [1, 4])]);
    expect(b.finals?.winnerId).toBe(2);
    expect(b.champion?.fullName).toBe("City L2");
  });

  it("handles a series in progress and slots not filled yet", () => {
    const next = "2026-04-25T00:00:00Z";
    const b = build([series(1, 0, 1, 2, [2, 1], { nextGameDateTimeUTC: next }), series(2, 0, 1, 0, [0, 0])]);
    expect(b.west.R1[0]).toMatchObject({ winnerId: null, played: 3, nextGame: next });
    expect(b.west.R1[1]).toBeNull();
    expect(b.west.R2[0]?.bottom.team).toBeNull();
    expect(b.west.R2[0]?.winnerId).toBeNull();
    expect(b.finals).toBeNull();
    expect(b.champion).toBeNull();
  });

  it("ignores a missing or broken next game time", () => {
    const b = build([series(1, 0, 1, 2, [0, 0]), series(1, 1, 3, 4, [0, 0], { nextGameDateTimeUTC: "TBD" })]);
    expect(b.west.R1.slice(0, 2).map((s) => s?.nextGame)).toEqual([null, null]);
  });

  it("is null before the playoffs", () => {
    expect(buildNbaBracket(doc([]))).toBeNull();
    expect(buildNbaBracket({ league: "nba", season: 2026 })).toBeNull();
  });
});
