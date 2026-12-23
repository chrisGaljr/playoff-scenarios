import type { Season } from "./supabase/database.types";

export type SeasonSummary = Pick<Season, "id" | "sport" | "label" | "starts_at" | "ends_at">;

/**
 * The season a page should show: the one asked for in the URL if it exists,
 * else the most recently started season that is still running, else the newest.
 */
export function pickSeason(seasons: SeasonSummary[], requested: unknown, now = new Date()): SeasonSummary | null {
  if (typeof requested === "string") {
    const match = seasons.find((s) => s.id === requested);
    if (match) return match;
  }
  const t = now.getTime();
  const running = seasons.find((s) => Date.parse(s.starts_at) <= t && t <= Date.parse(s.ends_at));
  return running ?? seasons[0] ?? null;
}

export type BracketState = "notOpen" | "open" | "locked";

/** Whether bracket picks can be made. No lock time means the season has no bracket game yet. */
export function bracketState(locksAt: string | null, now = new Date()): BracketState {
  if (!locksAt) return "notOpen";
  return now.getTime() < Date.parse(locksAt) ? "open" : "locked";
}
