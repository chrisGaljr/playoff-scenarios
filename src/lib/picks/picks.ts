/**
 * Filling out a playoff bracket before it starts, for the NFL and the NBA.
 *
 * A bracket is a fixed list of slots (one per game or series). Slot ids are
 * positions, not Mongo ids: those contain the teams, which aren't known for the
 * later rounds when players pick. Only the first round's matchups are given;
 * every later one follows from the picks.
 *
 * This file is pure: the pick screen and the server action both use it.
 */

export type PickSport = "nfl" | "nba";
export const pickSports: readonly PickSport[] = ["nfl", "nba"];
export const isPickSport = (s: unknown): s is PickSport => s === "nfl" || s === "nba";

export interface PickTeam {
  id: string;
  abbr: string;
  name: string;
  seed: number;
  record: string | null;
  color: string | null;
  logo: string | { light: string; dark: string } | null;
}

/** Drawn on the left (AFC, West), on the right (NFC, East), or the final in the middle. */
export type Side = "l" | "r" | "final";

export interface Slot {
  id: string;
  /** 0 = first round … 3 = the final. */
  round: number;
  side: Side;
}

/** Two teams, top and bottom as drawn. Null: not known yet. */
export type Matchup = [string | null, string | null];

/** Everything the pick screen needs to know about a season's playoffs. */
export interface Field {
  sport: PickSport;
  /** Season number in Mongo: the year it started. */
  season: number;
  teams: Record<string, PickTeam>;
  /** First-round matchups by slot id. */
  first: Record<string, [string, string]>;
  /** NFL only: the 1 seeds, which skip the first round. */
  byes: { l: string; r: string } | null;
}

export interface Pick {
  winner: string;
  /** NBA: games in the series. NFL: winning margin. Null: not entered yet. */
  number: number | null;
}

/** Picks by slot id. */
export type Picks = Record<string, Pick>;

export const ROUND_COUNT = 4;

/** What a pick's number may be. */
export const numberRange: Record<PickSport, { min: number; max: number }> = {
  nfl: { min: 1, max: 99 },
  nba: { min: 4, max: 7 },
};

const slotLists: Record<PickSport, Slot[]> = {
  nfl: [
    ...(["l", "r"] as const).flatMap((side): Slot[] => {
      const c = side === "l" ? "afc" : "nfc";
      return [
        { id: `${c}-wc-4v5`, round: 0, side },
        { id: `${c}-wc-3v6`, round: 0, side },
        { id: `${c}-wc-2v7`, round: 0, side },
        // The 1 seed's game, then the other one.
        { id: `${c}-div-0`, round: 1, side },
        { id: `${c}-div-1`, round: 1, side },
        { id: `${c}-conf`, round: 2, side },
      ];
    }),
    { id: "sb", round: 3, side: "final" },
  ],
  nba: [
    ...(["l", "r"] as const).flatMap((side): Slot[] => {
      const c = side === "l" ? "west" : "east";
      return [
        ...[0, 1, 2, 3].map((i): Slot => ({ id: `${c}-r1-${i}`, round: 0, side })),
        ...[0, 1].map((i): Slot => ({ id: `${c}-r2-${i}`, round: 1, side })),
        { id: `${c}-cf`, round: 2, side },
      ];
    }),
    { id: "finals", round: 3, side: "final" },
  ],
};

/** Every slot of a sport's bracket, in drawing order. */
export const slotsOf = (sport: PickSport): readonly Slot[] => slotLists[sport];

export const slotsIn = (sport: PickSport, round: number, side: Side): Slot[] =>
  slotLists[sport].filter((s) => s.round === round && s.side === side);

/** The matchups of one round on one side, given the picks of the round before. */
function matchupsIn(field: Field, round: number, side: Side, picks: Picks): Matchup[] {
  const slots = slotsIn(field.sport, round, side);
  if (round === 0) return slots.map((s) => field.first[s.id]);

  const winners = (from: Side) => slotsIn(field.sport, round - 1, from).map((s) => picks[s.id]?.winner ?? null);
  if (side === "final") return [[winners("l")[0], winners("r")[0]]];

  const w = winners(side);
  const seed = (id: string) => field.teams[id].seed;
  const awayHome = (a: string, b: string): Matchup => (seed(a) > seed(b) ? [a, b] : [b, a]);

  if (field.sport === "nfl" && field.byes) {
    if (round === 1) {
      // The NFL reseeds: the 1 seed plays the lowest seed left, so the
      // matchups are only known once all three wild card games are picked.
      const bye = field.byes[side];
      const left = w.filter((id) => id !== null).sort((a, b) => seed(a) - seed(b));
      return left.length === 3 ? [[left[2], bye], awayHome(left[0], left[1])] : [[null, bye], [null, null]];
    }
    const [a, b] = w;
    return [a && b ? awayHome(a, b) : [a, b]];
  }
  // A fixed bracket: slots 0 and 1 feed slot 0, slots 2 and 3 feed slot 1.
  return slots.map((_, i) => [w[2 * i], w[2 * i + 1]]);
}

/** Every slot's matchup under these picks. */
export function matchups(field: Field, picks: Picks): Record<string, Matchup> {
  const out: Record<string, Matchup> = {};
  for (let round = 0; round < ROUND_COUNT; round++) {
    for (const side of ["l", "r", "final"] as const) {
      const slots = slotsIn(field.sport, round, side);
      if (slots.length === 0) continue;
      matchupsIn(field, round, side, picks).forEach((m, i) => (out[slots[i].id] = m));
    }
  }
  return out;
}

const pairKey = ([a, b]: Matchup) => (a && b ? [a, b].sort().join("|") : null);

/**
 * Picks `winner` in a slot. If that replaces another team, the new team also
 * takes over its wins in later rounds. When NFL reseeding then makes two picked
 * winners meet, that game becomes empty, and so do the later picks that need it.
 * A number stays only where the game still has the same teams and winner.
 */
export function pickWinner(field: Field, picks: Picks, slotId: string, winner: string): Picks {
  const slot = slotsOf(field.sport).find((s) => s.id === slotId);
  const before = matchups(field, picks);
  if (!slot || before[slotId].includes(null) || !before[slotId].includes(winner)) return picks;

  const old = picks[slotId]?.winner;
  if (old === winner) return picks;

  // Rounds up to this one stay as they are; later ones are rebuilt in order.
  const next: Picks = {};
  for (const s of slotsOf(field.sport)) if (s.round <= slot.round && picks[s.id]) next[s.id] = picks[s.id];
  next[slotId] = { winner, number: null };

  for (let round = slot.round + 1; round < ROUND_COUNT; round++) {
    for (const side of ["l", "r", "final"] as const) {
      const slots = slotsIn(field.sport, round, side);
      const earlier = slots.filter((s) => picks[s.id]);
      const winners = new Set(earlier.map((s) => (picks[s.id].winner === old ? winner : picks[s.id].winner)));
      const numbers = new Map(earlier.map((s) => [`${pairKey(before[s.id])}>${picks[s.id].winner}`, picks[s.id].number]));

      matchupsIn(field, round, side, next).forEach((m, i) => {
        const key = pairKey(m);
        const picked = m.filter((id) => id !== null && winners.has(id));
        if (!key || picked.length !== 1) return;
        const w = picked[0]!;
        next[slots[i].id] = { winner: w, number: numbers.get(`${key}>${w}`) ?? null };
      });
    }
  }
  return next;
}

/** Sets or clears the number of a slot that already has a winner. */
export function pickNumber(picks: Picks, slotId: string, number: number | null): Picks {
  return picks[slotId] ? { ...picks, [slotId]: { ...picks[slotId], number } } : picks;
}

const validNumber = (sport: PickSport, n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= numberRange[sport].min && n <= numberRange[sport].max;

/**
 * Only the picks that fit this bracket: known slots, winners who play in them,
 * numbers in range. `input` may be anything (it comes from the browser or the
 * database).
 */
export function cleanPicks(field: Field, input: unknown): Picks {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const picks: Picks = {};
  for (let round = 0; round < ROUND_COUNT; round++) {
    const known = matchups(field, picks);
    for (const { id } of slotsOf(field.sport).filter((s) => s.round === round)) {
      const pick = Object.hasOwn(raw, id) ? (raw[id] as Partial<Pick> | null) : null;
      if (typeof pick?.winner !== "string" || known[id].includes(null) || !known[id].includes(pick.winner)) continue;
      picks[id] = { winner: pick.winner, number: validNumber(field.sport, pick.number) ? pick.number : null };
    }
  }
  return picks;
}

/** Slots with both a winner and a number, out of all of them. */
export function progress(sport: PickSport, picks: Picks): { done: number; total: number; complete: boolean } {
  const total = slotsOf(sport).length;
  const done = slotsOf(sport).filter((s) => picks[s.id] && picks[s.id].number !== null).length;
  return { done, total, complete: done === total };
}

export function samePicks(a: Picks, b: Picks): boolean {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => b[k] && a[k].winner === b[k].winner && a[k].number === b[k].number)
  );
}

/** What has really happened: who won a game or series in each round, and who is out. */
export interface Results {
  won: string[][];
  out: string[];
}

/**
 * Whether a pick was right. It is about the team getting through the round, not
 * about whom it beat: the opponent may differ from the one the player expected.
 */
export function markOf(results: Results, round: number, winner: string): "right" | "wrong" | null {
  if (results.won[round].includes(winner)) return "right";
  return results.out.includes(winner) ? "wrong" : null;
}
