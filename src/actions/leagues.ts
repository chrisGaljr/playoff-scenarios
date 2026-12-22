"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionLocale } from "@/i18n/action";
import { localePath } from "@/i18n/config";
import { dictionaries, type Dictionary } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Every form sends a hidden "lang" field (LocaleField), so errors come back
// in the page's language and redirects keep the language prefix.

export type LeagueFormState = { error?: string; message?: string };

type LeagueFields = { name: string; description: string; is_public: boolean };

function readLeagueForm(formData: FormData, t: Dictionary): { error: string } | { fields: LeagueFields } {
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (name.length < 3 || name.length > 40) return { error: t.leagues.errors.nameLength };
  if (description.length > 280) return { error: t.leagues.errors.descriptionLength };
  return { fields: { name, description, is_public: formData.get("isPublic") === "on" } };
}

/** Turn the database's own messages into something a player can act on. */
function friendly(message: string | undefined, fallback: string, t: Dictionary): string {
  if (!message) return fallback;
  if (message.includes("at most 5 leagues")) return t.leagues.errors.ownerLimit;
  if (message.includes("league is full")) return t.leagues.errors.full;
  if (message.includes("league not found")) return t.leagues.errors.badInvite;
  return fallback;
}

/**
 * Owner actions are authorized by RLS (only the owner can kick, rotate or
 * delete; the owner can't remove themselves). This check only sends a
 * signed-out visitor to the login page, and back to the league, instead of
 * the error page.
 */
async function requireUserFor(leagueId: string, formData: FormData) {
  const locale = await actionLocale(formData);
  const user = await getCurrentUser();
  if (!user) {
    redirect(`${localePath(locale, "/login")}?next=${encodeURIComponent(localePath(locale, `/leagues/${leagueId}`))}`);
  }
  return { user, locale };
}

/** The league list and every league page. */
function revalidateLeagues() {
  revalidatePath("/[lang]/leagues", "layout");
}

export async function createLeague(_: LeagueFormState, formData: FormData): Promise<LeagueFormState> {
  const locale = await actionLocale(formData);
  const t = dictionaries[locale];
  const user = await getCurrentUser();
  if (!user) return { error: t.common.sessionEnded };

  const form = readLeagueForm(formData, t);
  if ("error" in form) return { error: form.error };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leagues")
    .insert({ ...form.fields, owner_id: user.id })
    .select("id")
    .single();
  if (error || !data) return { error: friendly(error?.message, t.leagues.errors.createFailed, t) };

  revalidateLeagues();
  redirect(localePath(locale, `/leagues/${data.id}`));
}

export async function updateLeague(leagueId: string, _: LeagueFormState, formData: FormData): Promise<LeagueFormState> {
  const t = dictionaries[await actionLocale(formData)];
  const user = await getCurrentUser();
  if (!user) return { error: t.common.sessionEnded };

  const form = readLeagueForm(formData, t);
  if ("error" in form) return { error: form.error };

  const supabase = await createClient();
  const { data, error } = await supabase.from("leagues").update(form.fields).eq("id", leagueId).select("id");
  if (error || !data?.length) return { error: t.leagues.errors.saveFailed };

  revalidateLeagues();
  refresh();
  return { message: t.common.saved };
}

export async function joinLeague(
  target: { code: string } | { leagueId: string },
  _: LeagueFormState,
  formData: FormData,
): Promise<LeagueFormState> {
  const locale = await actionLocale(formData);
  const t = dictionaries[locale];
  const user = await getCurrentUser();
  if (!user) return { error: t.common.sessionEnded };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "join_league",
    "code" in target ? { p_code: target.code } : { p_league: target.leagueId },
  );
  if (error || !data) return { error: friendly(error?.message, t.leagues.errors.joinFailed, t) };

  revalidateLeagues();
  redirect(localePath(locale, `/leagues/${data}`));
}

export async function leaveLeague(leagueId: string, formData: FormData) {
  const locale = await actionLocale(formData);
  const user = await getCurrentUser();
  if (!user) redirect(localePath(locale, "/login"));

  const supabase = await createClient();
  const { error } = await supabase.from("league_members").delete().eq("league_id", leagueId).eq("user_id", user.id);
  if (error) throw new Error("Couldn't leave the league.");

  revalidateLeagues();
  redirect(localePath(locale, "/leagues"));
}

export async function removeMember(leagueId: string, memberId: string, formData: FormData) {
  await requireUserFor(leagueId, formData);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("league_members")
    .delete()
    .eq("league_id", leagueId)
    .eq("user_id", memberId)
    .select("user_id");
  if (error || !data?.length) throw new Error("Couldn't remove that player. Only the owner can.");

  refresh();
}

export async function rotateInvite(leagueId: string, formData: FormData) {
  await requireUserFor(leagueId, formData);
  const supabase = await createClient();
  const { error } = await supabase.rpc("rotate_invite_code", { p_league: leagueId });
  if (error) throw new Error("Couldn't make a new invite link.");

  refresh();
}

export async function deleteLeague(leagueId: string, formData: FormData) {
  const { locale } = await requireUserFor(leagueId, formData);
  const supabase = await createClient();
  const { data, error } = await supabase.from("leagues").delete().eq("id", leagueId).select("id");
  if (error || !data?.length) throw new Error("Couldn't delete the league. Only the owner can.");

  revalidateLeagues();
  redirect(localePath(locale, "/leagues"));
}
