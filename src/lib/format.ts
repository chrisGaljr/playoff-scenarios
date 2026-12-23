import { intlLocale, type Locale } from "@/i18n/config";

/** Play money, e.g. 502,000 (en) or 502 000 (hu). */
export function money(n: number | string, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: 0 }).format(Number(n));
}

/** Plain counts such as simulation runs. */
export function count(n: number, locale: Locale): string {
  return n.toLocaleString(intlLocale[locale]);
}

/** A moment in the visitor's usual time zone, e.g. "Dec 27, 1:00 PM EST" (en) or "dec. 27. 19:00 CET" (hu). */
export function dateTime(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: locale === "hu" ? "Europe/Budapest" : "America/New_York",
    timeZoneName: "short",
  }).format(new Date(iso));
}
