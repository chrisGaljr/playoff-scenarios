"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDictionary, useLocale } from "@/i18n/client";
import { localePath, splitLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

// Sections arrive here as they are rebuilt from tippelde (bets and bracket picks still to come).
const links: { href: string; label: keyof Dictionary["nav"]; exact?: boolean }[] = [
  { href: "/", label: "home", exact: true },
  { href: "/leaderboard", label: "leaderboard" },
  { href: "/leagues", label: "leagues" },
  { href: "/nfl", label: "nfl" },
  { href: "/nba/bracket", label: "nba" },
];

/** Main nav with the current section highlighted. */
export default function NavLinks() {
  return <NavLinksView pathname={usePathname()} />;
}

/**
 * The nav itself. With no pathname nothing is highlighted: that is the
 * prerendered fallback for routes whose path is only known at request time.
 */
export function NavLinksView({ pathname }: { pathname: string | null }) {
  const locale = useLocale();
  const t = useDictionary();
  const current = pathname === null ? null : splitLocale(pathname).path;

  return (
    <nav aria-label={t.nav.label} className="flex gap-1 overflow-x-auto rounded-full bg-black/20 p-1">
      {links.map(({ href, label, exact }) => {
        const active = current !== null && (exact ? current === href : current === href || current.startsWith(`${href}/`));
        return (
          <Link key={href} className="tab whitespace-nowrap" href={localePath(locale, href)} aria-current={active ? "page" : undefined}>
            {t.nav[label]}
          </Link>
        );
      })}
    </nav>
  );
}
