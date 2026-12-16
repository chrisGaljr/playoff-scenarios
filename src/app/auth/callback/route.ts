import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, localePath, splitLocale } from "@/i18n/config";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing point for links in Supabase emails (sign-up confirmation, password
 * reset). Handles both the default PKCE `code` links and `token_hash` links
 * from custom email templates, then sends the user on to `next`.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;

  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  if (!ok) {
    // `next` carries the language prefix of the page the email was requested from.
    const locale = splitLocale(new URL(next, origin).pathname).locale ?? defaultLocale;
    return NextResponse.redirect(new URL(`${localePath(locale, "/login")}?error=link`, origin));
  }
  return NextResponse.redirect(new URL(next, origin));
}
