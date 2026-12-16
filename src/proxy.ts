import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, LOCALE_COOKIE, localePath, splitLocale, type Locale } from "@/i18n/config";
import { preferredLocale } from "@/i18n/negotiate";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";

const YEAR = 60 * 60 * 24 * 365;

/**
 * Runs before every page request and does two things:
 *
 * 1. Language. English pages have no prefix (/leagues); Hungarian ones do
 *    (/hu/leagues). Internally every page lives under app/[lang], so an
 *    unprefixed URL is rewritten to /en/…. Visiting /hu/… or /en/… counts as
 *    picking that language and is remembered in a cookie; /en/… then
 *    redirects to the clean URL. Unprefixed visits go to the remembered or
 *    preferred language (see src/i18n/negotiate.ts).
 *
 * 2. Session. Refreshes the Supabase session cookie so Server Components see a
 *    valid token. Access checks happen in the pages (src/lib/auth.ts).
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Email links land on /auth/callback, which is language-neutral.
  if (pathname.startsWith("/auth/")) return withSession(request, () => NextResponse.next({ request }));

  const { locale, path } = splitLocale(pathname);

  if (locale === defaultLocale) {
    // /en/leagues → /leagues, remembering that English was picked.
    const response = NextResponse.redirect(new URL(path + search, request.url));
    rememberLocale(response, defaultLocale);
    return response;
  }

  if (locale) {
    const response = await withSession(request, () => NextResponse.next({ request }));
    if (request.cookies.get(LOCALE_COOKIE)?.value !== locale) rememberLocale(response, locale);
    return response;
  }

  const preferred = preferredLocale(request);
  if (preferred !== defaultLocale) {
    return NextResponse.redirect(new URL(localePath(preferred, path) + search, request.url));
  }

  const internal = new URL(`/${defaultLocale}${path === "/" ? "" : path}${search}`, request.url);
  return withSession(request, () => NextResponse.rewrite(internal, { request }));
}

function rememberLocale(response: NextResponse, locale: Locale) {
  response.cookies.set(LOCALE_COOKIE, locale, { path: "/", maxAge: YEAR, sameSite: "lax" });
}

/** Refresh the Supabase session, writing any new cookies onto the response `makeResponse` builds. */
async function withSession(request: NextRequest, makeResponse: () => NextResponse): Promise<NextResponse> {
  let response = makeResponse();

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = makeResponse();
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Validates the token and refreshes it when it is about to expire.
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    // Every page, but not Next internals or files with an extension (icons, images, robots.txt).
    "/((?!_next/|__nextjs|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
