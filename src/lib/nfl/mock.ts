/**
 * Deterministic mock NFL season. Tweak the constants below and every
 * game/score regenerates consistently (same SEED → same season).
 *
 * Schedule follows the NFL's 17-game formula:
 *   6 division · 4 vs a same-conference division · 4 vs an other-conference
 *   division · 2 same-place same-conference · 1 same-place other-conference
 */
import { teams } from "./teams";
import type { Conference, Division, Game, Scenario, Team } from "./types";

export const SEASON = 2026;
export const COMPLETED_THROUGH_WEEK = 13; // weeks 1–13 FINAL, 14–18 SCHEDULED
const SEED = 2026;
const WEEKS = 18;
const WEEK1_SUNDAY_UTC = Date.UTC(2026, 8, 13, 17, 0); // Sun Sep 13 2026, 1pm ET
const HOME_FIELD_ELO = 50;
const TIE_RATE = 0.004;
// Playoff format and tiebreakers live in config/leagues/nfl.json.

// ---------------------------------------------------------------------------

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const DIVS: Division[] = ["East", "North", "South", "West"];
/** Teams of a division; array index doubles as last season's finishing place. */
const division = (c: Conference, d: Division) =>
  teams.filter((t) => t.conference === c && t.division === d);

type Matchup = { home: Team; away: Team };

function buildMatchups(): Matchup[] {
  const m: Matchup[] = [];
  /** Adds x-hosts-y, or y-hosts-x when `flip` is truthy (balances home games). */
  const add = (x: Team, y: Team, flip: unknown = false) =>
    m.push(flip ? { home: y, away: x } : { home: x, away: y });

  for (const c of ["AFC", "NFC"] as const) {
    // Division: home and away vs each rival.
    for (const d of DIVS) {
      const ts = division(c, d);
      for (let i = 0; i < 4; i++)
        for (let j = i + 1; j < 4; j++) {
          add(ts[i], ts[j]);
          add(ts[j], ts[i]);
        }
    }
    // Same-conference division rotation: East↔North, South↔West.
    for (const [a, b] of [[0, 1], [2, 3]]) {
      const A = division(c, DIVS[a]), B = division(c, DIVS[b]);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) add(A[i], B[j], (i + j) % 2);
    }
    // Same-place vs the two remaining same-conference divisions.
    for (let d = 0; d < 4; d++)
      for (const o of [0, 1, 2, 3].filter((o) => o !== d && o !== (d ^ 1) && o > d))
        for (let p = 0; p < 4; p++) {
          const x = division(c, DIVS[d])[p], y = division(c, DIVS[o])[p];
          add(x, y, p % 2);
        }
  }
  for (let d = 0; d < 4; d++) {
    const afc = division("AFC", DIVS[d]);
    // Other-conference division rotation: AFC d vs NFC d+1.
    const nfc = division("NFC", DIVS[(d + 1) % 4]);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) add(afc[i], nfc[j], (i + j) % 2);
    // 17th game: same place vs NFC d+2.
    const n17 = division("NFC", DIVS[(d + 2) % 4]);
    for (let p = 0; p < 4; p++) add(afc[p], n17[p], d % 2);
  }
  return m;
}

/**
 * Fit games into 18 weeks (each team plays once a week, 1 bye each).
 * Greedy, with Kempe-chain swaps when two teams share no free week.
 */
function assignWeeks(matchups: Matchup[]): (Matchup & { week: number })[] {
  const allWeeks = Array.from({ length: WEEKS }, (_, i) => i + 1);
  for (let attempt = 0; attempt < 50; attempt++) {
    const games = shuffle(matchups).map((g) => ({ ...g, week: 0 }));
    // teamId -> week -> index into games
    const slot = new Map(teams.map((t) => [t.id, new Map<number, number>()]));
    const set = (i: number, w: number) => {
      games[i].week = w;
      slot.get(games[i].home.id)!.set(w, i);
      slot.get(games[i].away.id)!.set(w, i);
    };
    const free = (id: string) => allWeeks.filter((w) => !slot.get(id)!.has(w));
    const other = (i: number, id: string) => (games[i].home.id === id ? games[i].away.id : games[i].home.id);

    const placeAll = games.every((g, i) => {
      const fu = free(g.home.id), fv = free(g.away.id);
      const common = fu.filter((w) => fv.includes(w));
      if (common.length) {
        set(i, pick(common));
        return true;
      }
      for (const a of shuffle(fu))
        for (const b of shuffle(fv)) {
          // Alternating a/b path starting at the away team via its week-a game.
          const path: number[] = [];
          let at = g.away.id, w = a;
          while (slot.get(at)!.has(w)) {
            const gi = slot.get(at)!.get(w)!;
            path.push(gi);
            at = other(gi, at);
            w = w === a ? b : a;
          }
          if (path.some((gi) => games[gi].home.id === g.home.id || games[gi].away.id === g.home.id)) continue;
          for (const gi of path) {
            slot.get(games[gi].home.id)!.delete(games[gi].week);
            slot.get(games[gi].away.id)!.delete(games[gi].week);
          }
          for (const gi of path) set(gi, games[gi].week === a ? b : a);
          set(i, a);
          return true;
        }
      return false;
    });
    if (placeAll) return games;
  }
  throw new Error("mock schedule: could not fit games into 18 weeks");
}

/** Hidden team strength driving mock results (Elo-like). */
export const mockRatings = new Map(
  teams.map((t) => [t.id, 1500 + Math.round((rand() + rand() + rand() - 1.5) * 220)]),
);

const LOSER_SCORES = [0, 3, 6, 7, 10, 10, 13, 14, 16, 17, 17, 20, 20, 21, 23, 24, 27];
const MARGINS = [1, 2, 3, 3, 3, 4, 4, 6, 7, 7, 7, 8, 10, 10, 11, 14, 14, 17, 21];

function playGame(home: Team, away: Team) {
  if (rand() < TIE_RATE) {
    const s = pick([13, 16, 20, 20, 23, 27]);
    return { homeScore: s, awayScore: s };
  }
  const diff = mockRatings.get(home.id)! + HOME_FIELD_ELO - mockRatings.get(away.id)!;
  const homeWins = rand() < 1 / (1 + 10 ** (-diff / 400));
  const lose = pick(LOSER_SCORES), win = lose + pick(MARGINS);
  return homeWins ? { homeScore: win, awayScore: lose } : { homeScore: lose, awayScore: win };
}

function buildGames(): Game[] {
  return assignWeeks(buildMatchups())
    .sort((a, b) => a.week - b.week || a.home.abbr.localeCompare(b.home.abbr))
    .map(({ home, away, week }) => {
      const final = week <= COMPLETED_THROUGH_WEEK;
      return {
        gameId: `mock-${SEASON}-w${String(week).padStart(2, "0")}-${away.abbr}-${home.abbr}`,
        season: SEASON,
        seasonType: "REG",
        week,
        gameTime: new Date(WEEK1_SUNDAY_UTC + (week - 1) * 7 * 864e5).toISOString(),
        homeTeamId: home.id,
        awayTeamId: away.id,
        status: final ? "FINAL" : "SCHEDULED",
        ...(final ? playGame(home, away) : {}),
      } satisfies Game;
    });
}

export const mockGames: Game[] = buildGames();

// ---------------------------------------------------------------------------
// Sample scenario: "Miami wins out".

const MIA = teams.find((t) => t.abbr === "MIA")!;
const now = new Date(WEEK1_SUNDAY_UTC + COMPLETED_THROUGH_WEEK * 7 * 864e5).toISOString();

export const mockScenarios: Scenario[] = [
  {
    scenarioId: "mock-mia-wins-out",
    season: SEASON,
    name: "Dolphins win out",
    focusTeamIds: [MIA.id],
    picks: mockGames
      .filter((g) => g.status === "SCHEDULED" && (g.homeTeamId === MIA.id || g.awayTeamId === MIA.id))
      .map((g) => ({ gameId: g.gameId, winnerTeamId: MIA.id })),
    createdAt: now,
    updatedAt: now,
  },
];
