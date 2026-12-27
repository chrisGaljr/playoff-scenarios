import { LocaleLink } from "@/i18n/client";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { money } from "@/lib/format";
import type { Season, SeasonStanding } from "@/lib/supabase/database.types";

/**
 * Season leaderboard. Ranked by net worth (cash plus open stakes), then bracket
 * points. Ties share a rank.
 */
export default function StandingsTable({ rows, me, caption, bracketsOf, t, locale }: {
  rows: SeasonStanding[];
  me?: string;
  caption: string;
  /** Links bracket points to the player's bracket in this season, where it can be opened. */
  bracketsOf?: Pick<Season, "id" | "sport">;
  t: Dictionary;
  locale: Locale;
}) {
  const c = t.standings;
  if (rows.length === 0) {
    return <p className="p-6 text-[14px] text-[var(--ink2)]">{c.empty}</p>;
  }

  const sorted = [...rows].sort(
    (a, b) => Number(b.net_worth) - Number(a.net_worth) || Number(b.bracket_points) - Number(a.bracket_points),
  );
  const ranks: number[] = [];
  sorted.forEach((r, i) => {
    const prev = sorted[i - 1];
    const tied = prev && Number(prev.net_worth) === Number(r.net_worth) && Number(prev.bracket_points) === Number(r.bracket_points);
    ranks.push(tied ? ranks[i - 1] : i + 1);
  });

  return (
    <div className="overflow-x-auto">
      <table className="t">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-12">{c.rank}</th>
            <th scope="col">{c.player}</th>
            <th scope="col" className="r">{c.netWorth}</th>
            <th scope="col" className="r">{c.cash}</th>
            <th scope="col" className="r">{c.atRisk}</th>
            <th scope="col" className="r">{c.betsWL}</th>
            <th scope="col" className="r">{c.bracket}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => {
            const mine = r.user_id === me;
            return (
              <tr key={r.user_id} aria-current={mine ? "true" : undefined} className={mine ? "[&>*]:!bg-[var(--navy-tint)]" : undefined}>
                <td className="font-semibold text-[var(--ink2)]">{ranks[i]}</td>
                <th scope="row" className="font-semibold">
                  {r.display_name}
                  {mine && <span className="chip chip-navy ml-2">{t.common.you}</span>}
                </th>
                <td className="r font-semibold">{money(r.net_worth, locale)}</td>
                <td className="r">{money(r.cash, locale)}</td>
                <td className="r">{money(r.at_risk, locale)}</td>
                <td className="r">{r.bets_won}-{r.bets_lost}</td>
                <td className="r">
                  {bracketsOf && r.bracket_public ? (
                    <LocaleLink
                      className="link"
                      href={`/players/${r.user_id}/brackets/${bracketsOf.sport}?season=${encodeURIComponent(bracketsOf.id)}`}
                      aria-label={`${money(r.bracket_points, locale)}. ${t.picks.player.link(r.display_name)}`}
                    >
                      {money(r.bracket_points, locale)}
                    </LocaleLink>
                  ) : (
                    money(r.bracket_points, locale)
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
