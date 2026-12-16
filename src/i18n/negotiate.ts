import type { NextRequest } from "next/server";
import { defaultLocale, hasLocale, LOCALE_COOKIE, type Locale } from "./config";

/**
 * The language for a visitor who opened a URL without a language prefix.
 * A language picked earlier (the cookie) always wins.
 *
 * This is the one place to add smarter defaults later, e.g. Hungarian for
 * visitors from Hungary. Most hosts pass the country in a header
 * (Vercel: "x-vercel-ip-country", Cloudflare: "cf-ipcountry"):
 *
 *   if (request.headers.get("x-vercel-ip-country") === "HU") return "hu";
 */
export function preferredLocale(request: NextRequest): Locale {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (hasLocale(saved)) return saved;
  return defaultLocale;
}
