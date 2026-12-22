import type { Conference } from "./types";

/**
 * NFL playoff bracket, built from a Mongo `series` doc (written by cg-api from
 * NFL.com data). This file is pure so it can be tested without a database;
 * src/lib/nfl/get-bracket.ts does the reading.
 */

export const ROUNDS = ["WC", "DIV", "CONF", "SB"] as const;
export type Round = (typeof ROUNDS)[number];

// --- Raw Mongo shape (only the fields we use) --------------------------------

export interface RawSeriesTeam {
  id: string;
  abbreviation: string;
  conferenceAbbr: string;
  fullName: string;
  nickName: string;
  primaryColor?: string;
  /** NFL.com logo URL with a "{formatInstructions}" placeholder. */
  currentLogo?: string;
  standings?: {
    playoffSeed?: number;
    regularWins?: number;
    regularLosses?: number;
    regularTies?: number;
  };
}

export interface RawSeriesGame {
  id: string;
  awayTeam: RawSeriesTeam;
  homeTeam: RawSeriesTeam;
  date?: string;
  time?: string;
  gameType?: string;
  gameSummary?: {
    phase?: string;
    awayScore?: number | null;
    homeScore?: number | null;
  } | null;
}

export interface RawSeriesWeek {
  season: number;
  week: number;
  weekType: string;
  byeTeams?: RawSeriesTeam[];
  games?: RawSeriesGame[];
}

export interface RawSeriesDoc {
  league: string;
  season: number;
  weeks: RawSeriesWeek[];
}

// --- App model ----------------------------------------------------------------

export interface BracketTeam {
  id: string;
  abbr: string;
  name: string; // nickname, e.g. "Seahawks"
  fullName: string;
  conference: Conference;
  seed: number | null;
  record: string | null; // regular season, e.g. "14-3" or "9-7-1"
  color: string | null;
  /** SVG logo URL, or null. */
  logo: string | null;
}

export type GameStatus = "scheduled" | "live" | "final";

export interface BracketGame {
  id: string;
  round: Round;
  away: BracketTeam;
  home: BracketTeam;
  awayScore: number | null;
  homeScore: number | null;
  status: GameStatus;
  overtime: boolean;
  winnerId: string | null;
  /** ISO kickoff time, if known. */
  kickoff: string | null;
  /** Game day in the US, "YYYY-MM-DD" (a late kickoff is already the next day in UTC). */
  date: string | null;
}

export interface ConferenceBracket {
  /** Teams that skipped the wild card round (the 1 seed). */
  byes: BracketTeam[];
  /** Games per round, higher home seed first. */
  WC: BracketGame[];
  DIV: BracketGame[];
  CONF: BracketGame[];
}

export interface Bracket {
  season: number;
  AFC: ConferenceBracket;
  NFC: ConferenceBracket;
  superBowl: BracketGame | null;
  champion: BracketTeam | null;
  /** True once every game is final: the bracket will not change again. */
  complete: boolean;
}

const isConference = (c: string): c is Conference => c === "AFC" || c === "NFC";
const isRound = (r: string): r is Round => (ROUNDS as readonly string[]).includes(r);

function toTeam(raw: RawSeriesTeam): BracketTeam {
  if (!isConference(raw.conferenceAbbr)) {
    throw new Error(`Unknown conference "${raw.conferenceAbbr}" for ${raw.abbreviation}`);
  }
  const s = raw.standings;
  const hasRecord = typeof s?.regularWins === "number" && typeof s?.regularLosses === "number";
  return {
    id: raw.id,
    abbr: raw.abbreviation,
    name: raw.nickName,
    fullName: raw.fullName,
    conference: raw.conferenceAbbr,
    seed: s?.playoffSeed ?? null,
    record: hasRecord
      ? `${s.regularWins}-${s.regularLosses}${s.regularTies ? `-${s.regularTies}` : ""}`
      : null,
    color: raw.primaryColor ?? null,
    logo: raw.currentLogo ? raw.currentLogo.replace("{formatInstructions}", "f_auto") : null,
  };
}

/** NFL.com phases: PREGAME, INGAME, HALFTIME, FINAL, FINAL_OVERTIME, … */
function statusOf(phase: string | undefined): GameStatus {
  if (!phase || phase === "PREGAME") return "scheduled";
  return phase.startsWith("FINAL") ? "final" : "live";
}

function toGame(raw: RawSeriesGame, round: Round): BracketGame {
  const away = toTeam(raw.awayTeam);
  const home = toTeam(raw.homeTeam);
  const summary = raw.gameSummary ?? {};
  const awayScore = typeof summary.awayScore === "number" ? summary.awayScore : null;
  const homeScore = typeof summary.homeScore === "number" ? summary.homeScore : null;
  const status = statusOf(summary.phase);
  const decided = status === "final" && awayScore !== null && homeScore !== null && awayScore !== homeScore;
  return {
    id: raw.id,
    round,
    away,
    home,
    awayScore,
    homeScore,
    status,
    overtime: summary.phase?.includes("OVERTIME") ?? false,
    winnerId: decided ? (awayScore > homeScore ? away.id : home.id) : null,
    kickoff: raw.time ?? null,
    date: raw.date ?? null,
  };
}

const bySeed = (a: BracketGame, b: BracketGame) => (a.home.seed ?? 99) - (b.home.seed ?? 99);

/** Turns a Mongo `series` doc into the bracket the page shows. */
export function buildBracket(doc: RawSeriesDoc): Bracket {
  const empty = (): ConferenceBracket => ({ byes: [], WC: [], DIV: [], CONF: [] });
  const conf: Record<Conference, ConferenceBracket> = { AFC: empty(), NFC: empty() };
  let superBowl: BracketGame | null = null;

  for (const week of doc.weeks ?? []) {
    if (!isRound(week.weekType)) continue; // e.g. the Pro Bowl
    const round = week.weekType;
    for (const bye of week.byeTeams ?? []) {
      const team = toTeam(bye);
      conf[team.conference].byes.push(team);
    }
    for (const raw of week.games ?? []) {
      const game = toGame(raw, round);
      if (round === "SB") superBowl = game;
      else conf[game.home.conference][round].push(game);
    }
  }

  for (const c of Object.values(conf)) {
    c.byes.sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));
    for (const round of ["WC", "DIV", "CONF"] as const) c[round].sort(bySeed);
  }

  const champion = superBowl?.winnerId
    ? superBowl.winnerId === superBowl.home.id ? superBowl.home : superBowl.away
    : null;

  // 6 + 4 + 2 + 1 games in the current 14-team format.
  const games = [...Object.values(conf).flatMap((c) => [...c.WC, ...c.DIV, ...c.CONF]), ...(superBowl ? [superBowl] : [])];
  const complete = champion !== null && games.every((g) => g.status === "final");

  return { season: doc.season, AFC: conf.AFC, NFC: conf.NFC, superBowl, champion, complete };
}

/** A first-column entry: a 1 seed's bye, a wild card game, or not known yet. */
export type WildCardSlot = { kind: "bye"; team: BracketTeam } | { kind: "game"; game: BracketGame } | null;

/** One conference laid out as a drawn bracket: 4 → 2 → 1, each pair feeding the slot beside it. */
export interface ConferenceLayout {
  wc: WildCardSlot[]; // 4 slots: [0,1] feed div[0], [2,3] feed div[1]
  div: (BracketGame | null)[]; // 2 slots
  conf: BracketGame | null;
}

const slotTeams = (s: NonNullable<WildCardSlot>) => (s.kind === "bye" ? [s.team.id] : [s.game.home.id, s.game.away.id]);

/**
 * Orders the wild card column so the connector lines are true. The NFL reseeds
 * after the wild card round, so which games feed which divisional game is only
 * known once the divisional games are set; until then: the bye, then the wild
 * card games from the 4 seed's down to the 2 seed's.
 */
export function layoutConference(c: ConferenceBracket): ConferenceLayout {
  const entries: NonNullable<WildCardSlot>[] = [
    ...c.byes.map((team) => ({ kind: "bye" as const, team })),
    ...[...c.WC].sort((a, b) => (b.home.seed ?? 0) - (a.home.seed ?? 0)).map((game) => ({ kind: "game" as const, game })),
  ];
  const ordered: NonNullable<WildCardSlot>[] = [];
  const place = (teamId: string) => {
    const entry = entries.find((e) => slotTeams(e).includes(teamId));
    if (entry && !ordered.includes(entry)) ordered.push(entry);
  };
  for (const g of c.DIV) {
    place(g.home.id);
    place(g.away.id);
  }
  for (const e of entries) if (!ordered.includes(e)) ordered.push(e);

  const pad = <T>(items: T[], n: number): (T | null)[] => [...items, ...Array<null>(Math.max(0, n - items.length)).fill(null)];
  return { wc: pad(ordered, 4), div: pad(c.DIV, 2), conf: c.CONF[0] ?? null };
}

/** First and last game day ("YYYY-MM-DD") of each round, for the round headers. */
export function roundDates(b: Bracket): Record<Round, { from: string; to: string } | null> {
  const games: Record<Round, BracketGame[]> = {
    WC: [...b.AFC.WC, ...b.NFC.WC],
    DIV: [...b.AFC.DIV, ...b.NFC.DIV],
    CONF: [...b.AFC.CONF, ...b.NFC.CONF],
    SB: b.superBowl ? [b.superBowl] : [],
  };
  const span = (list: BracketGame[]) => {
    const days = list.map((g) => g.date).filter((d): d is string => d !== null).sort();
    return days.length ? { from: days[0], to: days[days.length - 1] } : null;
  };
  return { WC: span(games.WC), DIV: span(games.DIV), CONF: span(games.CONF), SB: span(games.SB) };
}

/** "2025–26": NFL seasons are named by their starting year and end in the next. */
export function seasonLabel(season: number): string {
  return `${season}–${String(season + 1).slice(-2)}`;
}

/** Super Bowl number in Roman numerals: the 2025 season ends in Super Bowl LX. */
export function superBowlNumeral(season: number): string {
  let n = season - 1965;
  const table: [number, string][] = [
    [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let out = "";
  for (const [value, numeral] of table) {
    while (n >= value) {
      out += numeral;
      n -= value;
    }
  }
  return out;
}
