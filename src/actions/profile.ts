"use server";

import { revalidatePath } from "next/cache";
import { actionLocale } from "@/i18n/action";
import { dictionaries } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ProfileState = { error?: string; message?: string };

export async function updateDisplayName(_: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = dictionaries[await actionLocale(formData)];
  const user = await getCurrentUser();
  if (!user) return { error: t.common.sessionEnded };

  const raw = formData.get("displayName");
  const displayName = typeof raw === "string" ? raw.trim() : "";
  if (!displayName || displayName.length > 40) return { error: t.profile.nameLength };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ display_name: displayName }).eq("id", user.id);
  if (error) return { error: t.profile.saveFailed };

  // The name shows in the header and on every board.
  revalidatePath("/[lang]", "layout");
  return { message: t.common.saved };
}
