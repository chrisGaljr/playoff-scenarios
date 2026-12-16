"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Sections arrive here as they are rebuilt from tippelde (bets and brackets still to come).
const links = [
  { href: "/", label: "Home", exact: true },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/leagues", label: "Leagues" },
  { href: "/nfl", label: "NFL Scenarios" },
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
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto rounded-full bg-black/20 p-1">
      {links.map(({ href, label, exact }) => {
        const active = pathname !== null && (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
        return (
          <Link key={href} className="tab whitespace-nowrap" href={href} aria-current={active ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
