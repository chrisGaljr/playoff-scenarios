import { intlLocale, type Locale } from "@/i18n/config";

/** Play money, e.g. 502,000 (en) or 502 000 (hu). */
export function money(n: number | string, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: 0 }).format(Number(n));
}

/** Plain counts such as simulation runs. */
export function count(n: number, locale: Locale): string {
  return n.toLocaleString(intlLocale[locale]);
}
