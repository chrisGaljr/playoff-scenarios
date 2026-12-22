import { LocaleLink } from "@/i18n/client";
import type { Dictionary } from "@/i18n/dictionaries";

/** Switches between the NFL pages. Plain links, so it works without JavaScript. */
export default function NflTabs({ current, t }: { current: "scenarios" | "bracket"; t: Dictionary["nflNav"] }) {
  const tabs = [
    { key: "scenarios", href: "/nfl", label: t.scenarios },
    { key: "bracket", href: "/nfl/bracket", label: t.bracket },
  ] as const;
  return (
    <nav aria-label={t.label} className="seg">
      {tabs.map((tab) => (
        <LocaleLink key={tab.key} href={tab.href} aria-current={tab.key === current ? "page" : undefined}>
          {tab.label}
        </LocaleLink>
      ))}
    </nav>
  );
}
