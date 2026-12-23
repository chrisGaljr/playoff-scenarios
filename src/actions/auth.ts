"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { localePath } from "@/i18n/config";
import { dictionaries } from "@/i18n/dictionaries";
import { actionLocale } from "@/i18n/action";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; message?: string; email?: string };

/**
 * The site address put in email links. SITE_URL when set (always set it in
 * production): request headers can be spoofed on some hosts, which would let
 * someone send a real reset email whose link points at their own site. The
 * headers are a fallback for local development.
 */
async function siteOrigin() {
  const configured = process.env.SITE_URL;
  if (configured) return new URL(configured).origin;
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const locale = await actionLocale(formData);
  const t = dictionaries[locale].auth.errors;
  const email = text(formData, "email");
  const password = formData.get("password");
  if (!email || typeof password !== "string" || !password) {
    return { error: t.missingLogin, email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: t.notConfirmed, email };
    }
    return { error: t.wrongLogin, email };
  }

  redirect(safeNext(formData.get("next"), localePath(locale, "/")));
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const locale = await actionLocale(formData);
  const dict = dictionaries[locale].auth;
  const t = dict.errors;
  const email = text(formData, "email");
  const displayName = text(formData, "displayName");
  const password = formData.get("password");

  if (!email || !displayName || typeof password !== "string") {
    return { error: t.missingFields, email };
  }
  if (displayName.length > 40) return { error: t.nameTooLong, email };
  if (password.length < 8) return { error: t.shortPassword, email };

  const next = safeNext(formData.get("next"), localePath(locale, "/"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // full_name becomes the profile's display name (handle_new_user trigger).
      // locale lets the Supabase email templates pick a language.
      data: { full_name: displayName, locale },
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    if (error.code === "weak_password") return { error: error.message, email };
    if (error.code === "over_email_send_rate_limit") return { error: t.rateLimited, email };
    return { error: t.signupFailed, email };
  }

  // With email confirmation on, there is no session until the link is clicked.
  if (!data.session) {
    return { message: dict.confirmSent(email), email };
  }
  redirect(next);
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const locale = await actionLocale(formData);
  const dict = dictionaries[locale].auth;
  const email = text(formData, "email");
  if (!email) return { error: dict.errors.missingEmail };

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(localePath(locale, "/account/password"))}`,
  });

  // Same answer whether or not the address has an account.
  return { message: dict.resetSent(email), email };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const locale = await actionLocale(formData);
  const t = dictionaries[locale].auth.errors;
  const password = formData.get("password");
  if (typeof password !== "string" || password.length < 8) return { error: t.shortPassword };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: t.samePassword };
    return { error: t.passwordFailed };
  }
  redirect(localePath(locale, "/profile/settings?password=updated"));
}

export async function signOut(formData: FormData) {
  const locale = await actionLocale(formData);
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(localePath(locale, "/"));
}
