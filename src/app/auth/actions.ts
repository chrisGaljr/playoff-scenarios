"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; message?: string; email?: string };

async function siteOrigin() {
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
  const email = text(formData, "email");
  const password = formData.get("password");
  if (!email || typeof password !== "string" || !password) {
    return { error: "Enter your email and password.", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Confirm your email first. Check your inbox for the link.", email };
    }
    return { error: "Wrong email or password.", email };
  }

  redirect(safeNext(formData.get("next")));
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email");
  const displayName = text(formData, "displayName");
  const password = formData.get("password");

  if (!email || !displayName || typeof password !== "string") {
    return { error: "Fill in every field.", email };
  }
  if (displayName.length > 40) return { error: "Keep your name under 40 characters.", email };
  if (password.length < 8) return { error: "Use a password of at least 8 characters.", email };

  const next = safeNext(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Picked up by the handle_new_user trigger as the profile's display name.
      data: { full_name: displayName },
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    if (error.code === "weak_password") return { error: error.message, email };
    if (error.code === "over_email_send_rate_limit") {
      return { error: "Too many sign-ups right now. Try again in a few minutes.", email };
    }
    return { error: "Couldn't create the account. Try again.", email };
  }

  // With email confirmation on, there is no session until the link is clicked.
  if (!data.session) {
    return { message: `We sent a confirmation link to ${email}. Open it to finish signing up.`, email };
  }
  redirect(next);
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email");
  if (!email) return { error: "Enter your email." };

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/account/password`,
  });

  // Same answer whether or not the address has an account.
  return { message: `If ${email} has an account, a reset link is on its way.`, email };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const password = formData.get("password");
  if (typeof password !== "string" || password.length < 8) {
    return { error: "Use a password of at least 8 characters." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "That's your current password. Pick a new one." };
    return { error: "Couldn't change the password. Open the reset link again." };
  }
  redirect("/profile?password=updated");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
