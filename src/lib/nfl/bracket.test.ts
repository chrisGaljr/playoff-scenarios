import { describe, expect, it } from "vitest";
import { buildBracket, layoutConference, roundDates, seasonLabel, superBowlNumeral, type RawSeriesDoc, type RawSeriesGame, type RawSeriesTeam } from "./bracket";

const team = (abbr: string, conf: "AFC" | "NFC", seed: number, w = 10, l = 7, ties = 0): RawSeriesTeam => ({
  id: `id-${abbr}`,
  abbreviation: abbr,
  conferenceAbbr: conf,
  fullName: `${abbr} Full`,
  nickName: `${abbr} Nick`,
  primaryColor: "#123456",
  currentLogo: `https://static.www.nfl.com/{formatInstructions}/league/api/clubs/logos/${abbr}`,
  standings: { playoffSeed: seed, regularWins: w, regularLosses: l, regularTies: ties },
});

const game = (id: string, away: RawSeriesTeam, home: RawSeriesTeam, score?: [number, number], phase = "FINAL"): RawSeriesGame => ({
  id,
  awayTeam: away,
  homeTeam: home,
  date: "2026-01-10",
  time: "2026-01-11T01:00:00Z",
  gameSummary: score ? { phase, awayScore: score[0], homeScore: score[1] } : { phase: "PREGAME" },
});

const DEN = team("DEN", "AFC", 1, 14, 3);
const NE = team("NE", "AFC", 2);
const BUF = team("BUF", "AFC", 6);
const SEA = team("SEA", "NFC", 1, 14, 3);
const LAR = team("LAR", "NFC", 5, 9, 7, 1);
const CAR = team("CAR", "NFC", 4);

function doc(weeks: RawSeriesDoc["weeks"]): RawSeriesDoc {
  return { league: "nfl", season: 2025, weeks };
}

describe("buildBracket", () => {
  const full = buildBracket(doc([
    {
      season: 2025, week: 1, weekType: "WC", byeTeams: [SEA, DEN],
      games: [game("wc2", LAR, CAR, [34, 31]), game("wc1", BUF, NE, [10, 20], "FINAL_OVERTIME")],
    },
    { season: 2025, week: 2, weekType: "DIV", games: [game("div1", NE, DEN, [24, 21])] },
    { season: 2025, week: 3, weekType: "CONF", games: [game("conf1", LAR, SEA, [17, 27])] },
    { season: 2025, week: 4, weekType: "SB", games: [game("sb", SEA, NE, [29, 13])] },
    { season: 2025, week: 5, weekType: "PRO", games: [] },
  ]));

  it("puts byes and games under the home team's conference", () => {
    expect(full.AFC.byes.map((t) => t.abbr)).toEqual(["DEN"]);
    expect(full.NFC.byes.map((t) => t.abbr)).toEqual(["SEA"]);
    expect(full.AFC.WC.map((g) => g.id)).toEqual(["wc1"]);
    expect(full.NFC.WC.map((g) => g.id)).toEqual(["wc2"]);
    expect(full.NFC.CONF.map((g) => g.id)).toEqual(["conf1"]);
  });

  it("decides winners from the final score", () => {
    const [wc] = full.NFC.WC;
    expect(wc.winnerId).toBe("id-LAR");
    expect(wc.status).toBe("final");
    expect(full.AFC.DIV[0].winnerId).toBe("id-NE");
  });

  it("flags overtime", () => {
    expect(full.AFC.WC[0].overtime).toBe(true);
    expect(full.NFC.WC[0].overtime).toBe(false);
  });

  it("formats records, including ties", () => {
    expect(full.NFC.byes[0].record).toBe("14-3");
    expect(full.NFC.WC[0].away.record).toBe("9-7-1");
  });

  it("names the champion and marks the bracket complete", () => {
    expect(full.superBowl?.id).toBe("sb");
    expect(full.champion?.abbr).toBe("SEA");
    expect(full.complete).toBe(true);
  });

  it("sorts each round by home seed", () => {
    const b = buildBracket(doc([{
      season: 2025, week: 1, weekType: "WC",
      games: [game("3v6", BUF, team("JAX", "AFC", 3)), game("2v7", team("LAC", "AFC", 7), NE)],
    }]));
    expect(b.AFC.WC.map((g) => g.id)).toEqual(["2v7", "3v6"]);
  });

  it("handles a bracket in progress", () => {
    const b = buildBracket(doc([{
      season: 2025, week: 1, weekType: "WC", byeTeams: [DEN],
      games: [game("live", BUF, NE, [7, 3], "INGAME"), game("later", LAR, CAR)],
    }]));
    expect(b.AFC.WC[0]).toMatchObject({ status: "live", winnerId: null, awayScore: 7 });
    expect(b.NFC.WC[0]).toMatchObject({ status: "scheduled", awayScore: null, homeScore: null });
    expect(b.superBowl).toBeNull();
    expect(b.champion).toBeNull();
    expect(b.complete).toBe(false);
  });
});

describe("labels", () => {
  it("names seasons by both years", () => {
    expect(seasonLabel(2025)).toBe("2025–26");
    expect(seasonLabel(2099)).toBe("2099–00");
  });

  it("numbers Super Bowls in Roman numerals", () => {
    expect(superBowlNumeral(2023)).toBe("LVIII");
    expect(superBowlNumeral(2024)).toBe("LIX");
    expect(superBowlNumeral(2025)).toBe("LX");
    expect(superBowlNumeral(2026)).toBe("LXI");
  });
});

describe("layoutConference", () => {
  const JAX = team("JAX", "AFC", 3);
  const HOU = team("HOU", "AFC", 5);
  const PIT = team("PIT", "AFC", 4);
  const LAC = team("LAC", "AFC", 7);
  const wcWeek = {
    season: 2025, week: 1, weekType: "WC", byeTeams: [DEN],
    games: [game("2v7", LAC, NE, [3, 16]), game("3v6", BUF, JAX, [27, 24]), game("4v5", HOU, PIT, [30, 6])],
  };
  const ids = (l: ReturnType<typeof layoutConference>) =>
    l.wc.map((s) => (s === null ? null : s.kind === "bye" ? `bye-${s.team.abbr}` : s.game.id));

  it("pairs wild card slots by the divisional game they feed", () => {
    const b = buildBracket(doc([
      wcWeek,
      // Reseeded: 1 hosts the lowest seed left (6 BUF), 2 hosts 5 HOU.
      { season: 2025, week: 2, weekType: "DIV", games: [game("d2", HOU, NE), game("d1", BUF, DEN)] },
    ]));
    const l = layoutConference(b.AFC);
    expect(ids(l)).toEqual(["bye-DEN", "3v6", "2v7", "4v5"]);
    expect(l.div.map((g) => g?.id)).toEqual(["d1", "d2"]);
    expect(l.conf).toBeNull();
  });

  it("uses a fixed order before the divisional round is set", () => {
    const l = layoutConference(buildBracket(doc([wcWeek])).AFC);
    expect(ids(l)).toEqual(["bye-DEN", "4v5", "3v6", "2v7"]);
    expect(l.div).toEqual([null, null]);
  });

  it("pads an empty conference", () => {
    const l = layoutConference(buildBracket(doc([])).NFC);
    expect(l.wc).toEqual([null, null, null, null]);
  });
});

describe("logos and round dates", () => {
  it("fills in the logo format", () => {
    const b = buildBracket(doc([{ season: 2025, week: 1, weekType: "WC", byeTeams: [DEN], games: [] }]));
    expect(b.AFC.byes[0].logo).toBe("https://static.www.nfl.com/f_auto/league/api/clubs/logos/DEN");
  });

  it("spans each round's game days", () => {
    const g = (id: string, date: string) => ({ ...game(id, BUF, NE, [1, 2]), date });
    const b = buildBracket(doc([
      { season: 2025, week: 1, weekType: "WC", games: [g("a", "2026-01-11"), g("b", "2026-01-10"), { ...g("c", "2026-01-12"), homeTeam: CAR, awayTeam: LAR }] },
      { season: 2025, week: 4, weekType: "SB", games: [g("sb", "2026-02-08")] },
    ]));
    const d = roundDates(b);
    expect(d.WC).toEqual({ from: "2026-01-10", to: "2026-01-12" });
    expect(d.SB).toEqual({ from: "2026-02-08", to: "2026-02-08" });
    expect(d.DIV).toBeNull();
  });
});
