import type { Season, Sport } from "./supabase/database.types";

export const seasonFields = [
  "label", "startsAt", "endsAt", "startingBankroll", "minStake", "maxStake", "bracketLocksAt",
] as const;

/** What the season form's inputs hold. Times are UTC, as "2027-06-30T23:59:59". */
export type SeasonValues = Record<(typeof seasonFields)[number], string>;

/** A new season also needs an id and a sport, which can't be changed afterwards. */
export type NewSeasonValues = SeasonValues & { id: string; sport: string };

export const sports = ["nba", "nfl", "ucl", "cfb"] as const satisfies readonly Sport[];

/** The database's own defaults for the amounts. */
export const blankSeason: NewSeasonValues = {
  id: "",
  sport: "",
  label: "",
  startsAt: "",
  endsAt: "",
  startingBankroll: "500000",
  minStake: "20",
  maxStake: "100000",
  bracketLocksAt: "",
};

/** An id like "nba-k3x9q2mf", or "season-…" before a sport is chosen. */
export function randomSeasonId(sport: string): string {
  const letters = "abcdefghijkmnpqrstuvwxyz23456789"; // 32, without the easily confused l, o, 0 and 1
  const random = Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => letters[n % letters.length]).join("");
  return `${sport || "season"}-${random}`;
}

export type SeasonFormError = "id" | "sport" | "label" | "dates" | "dateOrder" | "bankroll" | "stakes";

type EditableSeason = Pick<
  Season,
  "label" | "starts_at" | "ends_at" | "starting_bankroll" | "min_stake" | "max_stake" | "bracket_locks_at"
>;

/** A stored time as a datetime-local value in UTC. */
function toInput(iso: string | null): string {
  return iso ? new Date(iso).toISOString().slice(0, 19) : "";
}

/** A datetime-local value read as UTC. Browsers leave the seconds out when they are zero. */
function fromInput(value: string): string | null {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2})?(\.\d+)?$/.exec(value);
  if (!match) return null;
  const date = new Date(`${match[1]}${match[2] ?? ":00"}Z`);
  // Date rolls Feb 31 over to March; treat it as invalid instead.
  if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(match[1])) return null;
  return date.toISOString();
}

/** A whole amount above zero. */
function amount(value: string): number | null {
  const n = /^\d+$/.test(value) ? Number(value) : 0;
  return n > 0 && Number.isSafeInteger(n) ? n : null;
}

export function seasonValues(season: EditableSeason): SeasonValues {
  return {
    label: season.label,
    startsAt: toInput(season.starts_at),
    endsAt: toInput(season.ends_at),
    startingBankroll: String(season.starting_bankroll),
    minStake: String(season.min_stake),
    maxStake: String(season.max_stake),
    bracketLocksAt: toInput(season.bracket_locks_at),
  };
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function readSeasonValues(formData: FormData): SeasonValues {
  return Object.fromEntries(seasonFields.map((name) => [name, text(formData, name)])) as SeasonValues;
}

export function readNewSeasonValues(formData: FormData): NewSeasonValues {
  return { ...readSeasonValues(formData), id: text(formData, "id"), sport: text(formData, "sport") };
}

/** Checks the same rules as the constraints on public.seasons, so each gets its own message. */
export function parseSeason(values: SeasonValues): { error: SeasonFormError } | { season: EditableSeason } {
  if (!values.label || values.label.length > 60) return { error: "label" };

  const starts_at = fromInput(values.startsAt);
  const ends_at = fromInput(values.endsAt);
  const bracket_locks_at = values.bracketLocksAt ? fromInput(values.bracketLocksAt) : null;
  if (!starts_at || !ends_at || (values.bracketLocksAt && !bracket_locks_at)) return { error: "dates" };
  if (ends_at <= starts_at) return { error: "dateOrder" };

  const starting_bankroll = amount(values.startingBankroll);
  if (!starting_bankroll) return { error: "bankroll" };
  const min_stake = amount(values.minStake);
  const max_stake = amount(values.maxStake);
  if (!min_stake || !max_stake || max_stake < min_stake) return { error: "stakes" };

  return { season: { label: values.label, starts_at, ends_at, starting_bankroll, min_stake, max_stake, bracket_locks_at } };
}

export function parseNewSeason(
  values: NewSeasonValues,
): { error: SeasonFormError } | { season: EditableSeason & Pick<Season, "id" | "sport"> } {
  // Ids appear in URLs and have to match cg-api's season keys in Mongo, e.g. "nba-2026".
  if (values.id.length > 40 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(values.id)) return { error: "id" };
  const sport = sports.find((s) => s === values.sport);
  if (!sport) return { error: "sport" };

  const parsed = parseSeason(values);
  return "error" in parsed ? parsed : { season: { id: values.id, sport, ...parsed.season } };
}
