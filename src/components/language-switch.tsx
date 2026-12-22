"use client";

import { usePathname } from "next/navigation";
import { useDictionary, useLocale } from "@/i18n/client";
import { locales, splitLocale } from "@/i18n/config";

/**
 * EN / HU switch. Links always carry an explicit prefix (/en/…, /hu/…) so the
 * proxy remembers the choice; /en/… then redirects to the clean English URL.
 * Plain <a> on purpose: a full page load lets the browser store the language
 * cookie from the redirect, which a client-side navigation doesn't reliably do.
 */
export default function LanguageSwitch() {
  return <LanguageSwitchView pathname={usePathname()} />;
}

export function LanguageSwitchView({ pathname }: { pathname: string | null }) {
  const current = useLocale();
  const t = useDictionary();
  const path = pathname ? splitLocale(pathname).path : "/";

  return (
    <nav aria-label={t.header.language} className="flex rounded-full bg-black/20 p-1">
      {locales.map((l) => (
        <a
          key={l}
          href={`/${l}${path === "/" ? "" : path}`}
          hrefLang={l}
          lang={l}
          aria-current={l === current ? "true" : undefined}
          className="tab !min-h-8 !px-2.5 !text-[13px] uppercase aria-[current=true]:!bg-white aria-[current=true]:!text-[#1e3a8a]"
        >
          {l}
        </a>
      ))}
    </nav>
  );
}
