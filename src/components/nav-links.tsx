"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Sections arrive here as they are rebuilt from tippelde (leagues, leaderboard, bets, brackets).
const links = [
  { href: "/", label: "Home", exact: true },
  { href: "/nfl", label: "NFL Scenarios" },
];

export default function NavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto rounded-full bg-black/20 p-1">
      {links.map(({ href, label, exact }) => {
        const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} className="tab whitespace-nowrap" href={href} aria-current={active ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
