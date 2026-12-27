"use server";

import { refresh, revalidatePath } from "next/cache";
import { defaultLocale, hasLocale, type Locale } from "@/i18n/config";
import { dictionaries } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth";
import { getPlayoffs } from "@/lib/picks/get-picks";
import { cleanPicks, samePicks, type Picks } from "@/lib/picks/picks";
import { bracketState } from "@/lib/seasons";
import { createClient } from "@/lib/supabase/server";

export type SavePicksResult = { ok: true } | { ok: false; error: string };

/** Saves a bracket, finished or not. The first save joins the season. The lock is also enforced by the database. */
export async function savePicks(lang: Locale, seasonId: string, picks: Picks): Promise<SavePicksResult> {
  // Arguments come from the browser, so their types are only a promise.
  const t = dictionaries[hasLocale(lang) ? lang : defaultLocale];
  const fail = (error: string): SavePicksResult => ({ ok: false, error });
  if (!(await getCurrentUser())) return fail(t.common.sessionEnded);
  if (typeof seasonId !== "string" || typeof picks !== "object" || picks === null) return fail(t.picks.errors.invalid);

  try {
    const supabase = await createClient();
    const { data: season, error } = await supabase
      .from("seasons")
      .select("id, sport, bracket_locks_at")
      .eq("id", seasonId)
      .maybeSingle();
    if (error) throw error;
    if (!season || bracketState(season.bracket_locks_at) !== "open") return fail(t.picks.errors.locked);

    const field = (await getPlayoffs(season))?.field;
    if (!field) return fail(t.picks.errors.invalid);
    const clean = cleanPicks(field, picks);
    // Never save something other than what the player sees.
    if (!samePicks(clean, picks)) return fail(t.picks.errors.invalid);

    const { error: saveError } = await supabase.rpc("save_bracket", {
      p_season: season.id,
      p_picks: Object.entries(clean).map(([slot_id, { winner, number }]) => ({
        slot_id,
        winner_team_id: winner,
        games: field.sport === "nba" ? number : null,
        margin: field.sport === "nfl" ? number : null,
      })),
    });
    if (saveError?.message.includes("bracket is locked")) return fail(t.picks.errors.locked);
    if (saveError) throw saveError;
  } catch (error) {
    console.error("Saving a bracket failed", error);
    return fail(t.picks.errors.failed);
  }

  // The prompts to fill out a bracket, the profile and the leaderboard depend on it.
  revalidatePath("/[lang]", "layout");
  refresh();
  return { ok: true };
}
