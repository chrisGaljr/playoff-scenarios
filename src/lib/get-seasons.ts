import { createClient } from "@/lib/supabase/server";
import type { SeasonSummary } from "@/lib/seasons";

/** All seasons, newest first. */
export async function getSeasons(): Promise<SeasonSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("seasons")
    .select("id, sport, label, starts_at, ends_at")
    .order("starts_at", { ascending: false });
  return data ?? [];
}
