import "server-only";
import { cache } from "react";
import { getNbaBracket } from "@/lib/nba/get-bracket";
import { getBracket } from "@/lib/nfl/get-bracket";
import { bracketState, mongoSeason } from "@/lib/seasons";
import type { Season } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { nbaField, nbaResults, nflField, nflResults } from "./field";
import { cleanPicks, isPickSport, progress, type Field, type Picks, type PickSport, type Results } from "./picks";

export type PickSeason = Pick<Season, "id" | "sport" | "label" | "starts_at" | "ends_at" | "bracket_locks_at">;

/** Seasons of a sport that have a bracket game (a lock time is set), newest first. Throws if they can't be read. */
export const getPickSeasons = cache(async (sport: PickSport): Promise<PickSeason[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("seasons")
    .select("id, sport, label, starts_at, ends_at, bracket_locks_at")
    .eq("sport", sport)
    .not("bracket_locks_at", "is", null)
    .order("starts_at", { ascending: false });
  if (error) throw error;
  return data;
});

/** The real playoffs of a season: what to pick from, and the results so far. Null until every team is known. */
export async function getPlayoffs(season: Pick<Season, "id" | "sport">): Promise<{ field: Field; results: Results } | null> {
  const year = mongoSeason(season.id);
  if (year === null || !isPickSport(season.sport)) return null;
  if (season.sport === "nfl") {
    const bracket = await getBracket(year);
    const field = bracket && nflField(bracket);
    return field ? { field, results: nflResults(bracket) } : null;
  }
  const bracket = await getNbaBracket(year);
  const field = bracket && nbaField(bracket);
  return field ? { field, results: nbaResults(bracket) } : null;
}

/** A player's saved picks. Other players' are only readable after the lock. Throws if they can't be read. */
export async function getSavedPicks(field: Field, seasonId: string, userId: string): Promise<Picks> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bracket_picks")
    .select("slot_id, winner_team_id, games, margin")
    .eq("season_id", seasonId)
    .eq("user_id", userId);
  if (error) throw error;
  return cleanPicks(
    field,
    Object.fromEntries(data.map((p) => [p.slot_id, { winner: p.winner_team_id, number: field.sport === "nfl" ? p.margin : p.games }])),
  );
}

/** The season this player can still fill out or finish a bracket for, if any. */
export async function getOpenBracket(sport: PickSport, userId: string | undefined): Promise<{ season: PickSeason; started: boolean } | null> {
  const season = (await getPickSeasons(sport)).find((s) => bracketState(s.bracket_locks_at) === "open");
  const playoffs = season && (await getPlayoffs(season));
  if (!playoffs) return null;
  if (!userId) return { season, started: false };
  const picks = await getSavedPicks(playoffs.field, season.id, userId);
  return progress(sport, picks).complete ? null : { season, started: Object.keys(picks).length > 0 };
}
