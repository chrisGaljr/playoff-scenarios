import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { localePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string;
};

/**
 * The signed-in user, or null. Reads the session cookie, so call it inside a
 * <Suspense> boundary. Deduplicated per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const email = typeof claims.email === "string" ? claims.email : "";
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email,
    displayName: profile?.display_name ?? (email.split("@")[0] || "Player"),
  };
});

/**
 * Like getCurrentUser, but sends visitors to the login page and back afterwards.
 * `returnTo` is an app path ("/profile"); the current language is added.
 */
export async function requireUser(returnTo: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const locale = await getLocale();
    redirect(`${localePath(locale, "/login")}?next=${encodeURIComponent(localePath(locale, returnTo))}`);
  }
  return user;
}

/** Whether the signed-in user is in the `admins` table. Any failure counts as no. Deduplicated per request. */
export const isAdmin = cache(async (): Promise<boolean> => {
  if (!(await getCurrentUser())) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_admin");
  if (error) console.error("Checking for admin access failed", error);
  return data === true;
});

/** Like requireUser, but anyone signed in who isn't an admin gets the 404 page. */
export async function requireAdmin(returnTo: string): Promise<CurrentUser> {
  const user = await requireUser(returnTo);
  if (!(await isAdmin())) notFound();
  return user;
}
