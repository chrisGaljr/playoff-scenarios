import Link from "next/link";
import type { SeasonSummary } from "@/lib/seasons";

/** Season switcher as plain links, so it works without JavaScript and keeps the URL shareable. */
export default function SeasonPicker({ seasons, current, basePath }: {
  seasons: SeasonSummary[];
  current: string;
  basePath: string;
}) {
  if (seasons.length < 2) return null;
  return (
    <nav aria-label="Season" className="seg">
      {seasons.map((s) => (
        <Link
          key={s.id}
          href={`${basePath}?season=${encodeURIComponent(s.id)}`}
          aria-current={s.id === current ? "page" : undefined}
          scroll={false}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
