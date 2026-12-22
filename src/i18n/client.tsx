"use client";

import Link from "next/link";
import { createContext, use, type ComponentProps } from "react";
import { defaultLocale, localePath, type Locale } from "./config";
import { dictionaries, type Dictionary } from "./dictionaries";

const LocaleContext = createContext<Locale>(defaultLocale);

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale(): Locale {
  return use(LocaleContext);
}

export function useDictionary(): Dictionary {
  return dictionaries[useLocale()];
}

/**
 * next/link that keeps the visitor in their language: href="/leagues" becomes
 * "/hu/leagues" on Hungarian pages. Usable from Server Components too.
 */
export function LocaleLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  return <Link href={localePath(useLocale(), href)} {...props} />;
}

/** Hidden form field that tells a Server Action which language to answer in. */
export function LocaleField() {
  return <input type="hidden" name="lang" value={useLocale()} />;
}
