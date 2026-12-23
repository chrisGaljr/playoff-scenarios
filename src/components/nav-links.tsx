"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDictionary, useLocale } from "@/i18n/client";
import { localePath, splitLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import HeaderMenu, { MenuChevron } from "./header-menu";

type NavLink = { href: string; label: Exclude<keyof Dictionary["nav"], "label" | "sports">; exact?: boolean };

// New sports pages go in this list; the header itself doesn't get wider.
const sports: NavLink[] = [
  { href: "/nfl", label: "nfl", exact: true },
  { href: "/nfl/bracket", label: "nflBracket" },
  { href: "/nba/bracket", label: "nba" },
];

const sections: NavLink[] = [
  { href: "/leagues", label: "leagues" },
  { href: "/leaderboard", label: "leaderboard" },
];

type Variant = "bar" | "menu";

/** Main nav with the current section highlighted: a row on desktop ("bar"), a list in the mobile menu ("menu"). */
export default function NavLinks({ variant }: { variant: Variant }) {
  return <NavLinksView variant={variant} pathname={usePathname()} />;
}

/**
 * The nav itself. With no pathname nothing is highlighted: that is the
 * prerendered fallback for routes whose path is only known at request time.
 */
export function NavLinksView({ variant, pathname }: { variant: Variant; pathname: string | null }) {
  const locale = useLocale();
  const t = useDictionary();
  const current = pathname === null ? null : splitLocale(pathname).path;

  const isActive = ({ href, exact }: NavLink) =>
    current !== null && (current === href || (!exact && current.startsWith(`${href}/`)));

  const renderLink = (link: NavLink, className: string) => (
    <Link key={link.href} className={className} href={localePath(locale, link.href)} aria-current={isActive(link) ? "page" : undefined}>
      {t.nav[link.label]}
    </Link>
  );

  if (variant === "menu") {
    return (
      <nav aria-label={t.nav.label} className="flex flex-col">
        <span id="menu-sports" className="hdr-head">{t.nav.sports}</span>
        <div role="group" aria-labelledby="menu-sports" className="hdr-sub">
          {sports.map((link) => renderLink(link, "hdr-item"))}
        </div>
        {sections.map((link) => renderLink(link, "hdr-head"))}
      </nav>
    );
  }

  return (
    <nav aria-label={t.nav.label} className="flex self-stretch">
      <HeaderMenu
        className="relative flex"
        triggerClassName={`hdr-link ${sports.some(isActive) ? "hdr-link-on" : ""}`}
        panelClassName="left-0 min-w-52"
        trigger={<>{t.nav.sports} <MenuChevron /></>}
      >
        {sports.map((link) => renderLink(link, "hdr-item"))}
      </HeaderMenu>
      {sections.map((link) => renderLink(link, "hdr-link"))}
    </nav>
  );
}
