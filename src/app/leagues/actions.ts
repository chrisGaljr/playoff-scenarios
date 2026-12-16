"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type LeagueFormState = { error?: string; message?: string };

const SESSION_ENDED = "Your session ended. Log in again.";

type LeagueFields = { name: string; description: string; is_public: boolean };

function readLeagueForm(formData: FormData): { error: string } | { fields: LeagueFields } {
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (name.length < 3 || name.length > 40) return { error: "Name must be 3 to 40 characters." };
  if (description.length > 280) return { error: "Keep the description under 280 characters." };
  return { fields: { name, description, is_public: formData.get("isPublic") === "on" } };
}

/** Turn the database's own messages into something a player can act on. */
function friendly(message: string | undefined, fallback: string): string {
  if (!message) return fallback;
  if (message.includes("at most 5 leagues")) return "You already own 5 leagues. Delete one to start another.";
  if (message.includes("league is full")) return "This league is full (50 players).";
  if (message.includes("league not found")) return "That invite link doesn't work any more. Ask for a new one.";
  return fallback;
}

export async function createLeague(_: LeagueFormState, formData: FormData): Promise<LeagueFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: SESSION_ENDED };

  const form = readLeagueForm(formData);
  if ("error" in form) return { error: form.error };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leagues")
    .insert({ ...form.fields, owner_id: user.id })
    .select("id")
    .single();
  if (error || !data) return { error: friendly(error?.message, "Couldn't create the league. Try again.") };

  revalidatePath("/leagues");
  redirect(`/leagues/${data.id}`);
}

export async function updateLeague(leagueId: string, _: LeagueFormState, formData: FormData): Promise<LeagueFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: SESSION_ENDED };

  const form = readLeagueForm(formData);
  if ("error" in form) return { error: form.error };

  const supabase = await createClient();
  const { data, error } = await supabase.from("leagues").update(form.fields).eq("id", leagueId).select("id");
  if (error || !data?.length) return { error: "Couldn't save. Only the owner can change the league." };

  revalidatePath("/leagues");
  refresh();
  return { message: "Saved." };
}

export async function joinLeague(
  target: { code: string } | { leagueId: string },
): Promise<LeagueFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: SESSION_ENDED };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "join_league",
    "code" in target ? { p_code: target.code } : { p_league: target.leagueId },
  );
  if (error || !data) return { error: friendly(error?.message, "Couldn't join the league. Try again.") };

  revalidatePath("/leagues");
  redirect(`/leagues/${data}`);
}

export async function leaveLeague(leagueId: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { error } = await supabase.from("league_members").delete().eq("league_id", leagueId).eq("user_id", user.id);
  if (error) throw new Error("Couldn't leave the league.");

  revalidatePath("/leagues");
  redirect("/leagues");
}

export async function removeMember(leagueId: string, memberId: string) {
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

export async function rotateInvite(leagueId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("rotate_invite_code", { p_league: leagueId });
  if (error) throw new Error("Couldn't make a new invite link.");

  refresh();
}

export async function deleteLeague(leagueId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("leagues").delete().eq("id", leagueId).select("id");
  if (error || !data?.length) throw new Error("Couldn't delete the league. Only the owner can.");

  revalidatePath("/leagues");
  redirect("/leagues");
}
