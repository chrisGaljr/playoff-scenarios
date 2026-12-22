/**
 * Languages and how they appear in URLs.
 *
 * English is the default and has no prefix (/leagues); every other language
 * gets one (/hu/leagues). Paths themselves are never translated.
 */
export const locales = ["en", "hu"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** Remembers an explicit language choice (set when a prefixed URL is visited). */
export const LOCALE_COOKIE = "lang";

/** BCP 47 tags for Intl number and date formatting. */
export const intlLocale: Record<Locale, string> = { en: "en-US", hu: "hu-HU" };

export const localeNames: Record<Locale, string> = { en: "English", hu: "Magyar" };

export function hasLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/** An app path ("/leagues") as a URL in the given language ("/hu/leagues"). */
export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (locale === defaultLocale) return clean;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}

/**
 * Split a URL path into its language prefix and the app path.
 * "/hu/leagues" → { locale: "hu", path: "/leagues" }; "/leagues" → { locale: null, path: "/leagues" }.
 */
export function splitLocale(pathname: string): { locale: Locale | null; path: string } {
  const [, first, ...rest] = pathname.split("/");
  if (hasLocale(first)) return { locale: first, path: `/${rest.join("/")}` };
  return { locale: null, path: pathname || "/" };
}
