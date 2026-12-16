import { LocaleLink } from "@/i18n/client";
import type { SeasonSummary } from "@/lib/seasons";

/** Season switcher as plain links, so it works without JavaScript and keeps the URL shareable. */
export default function SeasonPicker({ seasons, current, basePath, label }: {
  seasons: SeasonSummary[];
  current: string;
  /** App path without language prefix, e.g. "/leaderboard". */
  basePath: string;
  label: string;
}) {
  if (seasons.length < 2) return null;
  return (
    <nav aria-label={label} className="seg">
      {seasons.map((s) => (
        <LocaleLink
          key={s.id}
          href={`${basePath}?season=${encodeURIComponent(s.id)}`}
          aria-current={s.id === current ? "page" : undefined}
          scroll={false}
        >
          {s.label}
        </LocaleLink>
      ))}
    </nav>
  );
}
