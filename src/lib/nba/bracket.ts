/**
 * NBA playoff bracket, built from a Mongo `series` doc (written by cg-api from
 * NBA.com data). This file is pure so it can be tested without a database;
 * src/lib/nba/get-bracket.ts does the reading.
 */

export type Round = "R1" | "R2" | "CF" | "F";

// --- Raw Mongo shape (only the fields we use) --------------------------------

export interface RawNbaSeries {
  seriesId: string;
  /** 1 = first round … 4 = NBA Finals. */
  roundNumber: number;
  /** Position in the round, top to bottom: the West's slots come first, then the East's. */
  displayOrderNumber: number;
  /** 0 until the series is decided. */
  seriesWinner: number;
  highSeedId: number;
  highSeedCity: string;
  highSeedName: string;
  highSeedTricode: string;
  highSeedRank: number;
  highSeedSeriesWins: number;
  highSeedRegSeasonWins: number;
  highSeedRegSeasonLosses: number;
  lowSeedId: number;
  lowSeedCity: string;
  lowSeedName: string;
  lowSeedTricode: string;
  lowSeedRank: number;
  lowSeedSeriesWins: number;
  lowSeedRegSeasonWins: number;
  lowSeedRegSeasonLosses: number;
  /** The team drawn on top: the one coming from the upper of the two feeding slots. */
  displayTopTeam: number;
  /** Empty when no game is scheduled. */
  nextGameDateTimeUTC?: string;
}

export interface RawNbaDoc {
  league: string;
  season: number;
  bracket?: { playoffBracketSeries?: RawNbaSeries[] };
}

// --- App model ----------------------------------------------------------------

export interface NbaTeam {
  id: number;
  abbr: string;
  fullName: string;
  seed: number | null;
  record: string | null; // regular season, e.g. "60-22"
  /** SVG logo URLs for light and dark backgrounds. */
  logo: { light: string; dark: string };
}

export interface SeriesSide {
  /** Null until the team is known. */
  team: NbaTeam | null;
  wins: number;
}

export interface NbaSeries {
  id: string;
  top: SeriesSide;
  bottom: SeriesSide;
  winnerId: number | null;
  /** Games finished so far. */
  played: number;
  /** ISO tip-off of the next game, if the series is still on and it is known. */
  nextGame: string | null;
}

type Slot = NbaSeries | null;

/** Slots in drawing order: R1[0,1] feed R2[0], R1[2,3] feed R2[1], both R2 feed CF. */
export interface NbaConference {
  R1: Slot[]; // 4
  R2: Slot[]; // 2
  CF: Slot;
}

export interface NbaBracket {
  season: number;
  west: NbaConference;
  east: NbaConference;
  finals: Slot;
  champion: NbaTeam | null;
}

const WINS_NEEDED = 4;

const logoUrl = (id: number, variant: "L" | "D") => `https://cdn.nba.com/logos/nba/${id}/primary/${variant}/logo.svg`;

function toSide(raw: RawNbaSeries, which: "highSeed" | "lowSeed"): SeriesSide {
  const id = raw[`${which}Id`];
  const wins = raw[`${which}SeriesWins`] || 0;
  if (!id) return { team: null, wins };
  const w = raw[`${which}RegSeasonWins`] || 0;
  const l = raw[`${which}RegSeasonLosses`] || 0;
  return {
    team: {
      id,
      abbr: raw[`${which}Tricode`],
      fullName: `${raw[`${which}City`]} ${raw[`${which}Name`]}`,
      seed: raw[`${which}Rank`] || null,
      record: w + l > 0 ? `${w}-${l}` : null,
      logo: { light: logoUrl(id, "L"), dark: logoUrl(id, "D") },
    },
    wins,
  };
}

function toSeries(raw: RawNbaSeries): NbaSeries {
  const high = toSide(raw, "highSeed");
  const low = toSide(raw, "lowSeed");
  const lowOnTop = low.team !== null && raw.displayTopTeam === low.team.id;
  const [top, bottom] = lowOnTop ? [low, high] : [high, low];
  const winner = [high, low].find((s) => s.team && (s.team.id === raw.seriesWinner || s.wins >= WINS_NEEDED));
  const next = raw.nextGameDateTimeUTC;
  return {
    id: raw.seriesId,
    top,
    bottom,
    winnerId: winner?.team?.id ?? null,
    played: high.wins + low.wins,
    nextGame: !winner && next && !Number.isNaN(Date.parse(next)) ? next : null,
  };
}

/** Turns a Mongo `series` doc into the bracket the page shows, or null if it has no playoff series yet. */
export function buildNbaBracket(doc: RawNbaDoc): NbaBracket | null {
  const all = doc.bracket?.playoffBracketSeries ?? [];
  if (all.length === 0) return null;

  const at = (round: number, order: number): Slot => {
    const raw = all.find((s) => s.roundNumber === round && s.displayOrderNumber === order);
    return raw ? toSeries(raw) : null;
  };
  const conference = (index: 0 | 1): NbaConference => ({
    R1: [0, 1, 2, 3].map((i) => at(1, index * 4 + i)),
    R2: [0, 1].map((i) => at(2, index * 2 + i)),
    CF: at(3, index),
  });

  const finals = at(4, 0);
  const champion = finals?.winnerId
    ? [finals.top.team, finals.bottom.team].find((t) => t?.id === finals.winnerId) ?? null
    : null;
  return { season: doc.season, west: conference(0), east: conference(1), finals, champion };
}
