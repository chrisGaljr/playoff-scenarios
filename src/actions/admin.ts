"use server";

import { refresh, revalidatePath } from "next/cache";
import { actionLocale } from "@/i18n/action";
import { dictionaries } from "@/i18n/dictionaries";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { parseNewSeason, parseSeason, readNewSeasonValues, readSeasonValues, type NewSeasonValues, type SeasonValues } from "@/lib/season-form";
import { createClient } from "@/lib/supabase/server";

/** `values` is what was typed, sent back with an error so the form keeps it. */
export type SeasonFormState = { error?: string; message?: string; values?: SeasonValues | NewSeasonValues };

// Both actions are also enforced by the database: only admins pass the write policy on seasons.

/** Season names and dates show on most pages. */
function revalidateSeasons() {
  revalidatePath("/[lang]", "layout");
  refresh();
}

export async function createSeason(_: SeasonFormState, formData: FormData): Promise<SeasonFormState> {
  const t = dictionaries[await actionLocale(formData)];
  const values = readNewSeasonValues(formData);
  if (!(await getCurrentUser())) return { error: t.common.sessionEnded, values };
  if (!(await isAdmin())) return { error: t.admin.errors.notAdmin, values };

  const parsed = parseNewSeason(values);
  if ("error" in parsed) return { error: t.admin.errors[parsed.error], values };

  const supabase = await createClient();
  const { error } = await supabase.from("seasons").insert(parsed.season);
  // 23505: a season with this id exists.
  if (error?.code === "23505") return { error: t.admin.errors.idTaken, values };
  if (error) {
    console.error("Creating a season failed", error);
    return { error: t.admin.errors.createFailed, values };
  }

  revalidateSeasons();
  return { message: t.admin.created(parsed.season.label) };
}

export async function updateSeason(seasonId: string, _: SeasonFormState, formData: FormData): Promise<SeasonFormState> {
  const t = dictionaries[await actionLocale(formData)];
  const values = readSeasonValues(formData);
  if (!(await getCurrentUser())) return { error: t.common.sessionEnded, values };
  if (!(await isAdmin())) return { error: t.admin.errors.notAdmin, values };

  const parsed = parseSeason(values);
  if ("error" in parsed) return { error: t.admin.errors[parsed.error], values };

  const supabase = await createClient();
  const { data, error } = await supabase.from("seasons").update(parsed.season).eq("id", seasonId).select("id");
  if (error || !data?.length) {
    console.error("Saving a season failed", error);
    return { error: t.admin.errors.saveFailed, values };
  }

  revalidateSeasons();
  return { message: t.common.saved };
}
