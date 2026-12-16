import type { SeasonStanding } from "@/lib/supabase/database.types";
import { money } from "@/lib/format";

/**
 * Season leaderboard. Ranked by net worth (cash plus open stakes), then bracket
 * points. Ties share a rank.
 */
export default function StandingsTable({ rows, me, caption }: {
  rows: SeasonStanding[];
  me?: string;
  caption: string;
}) {
  if (rows.length === 0) {
    return <p className="p-6 text-[14px] text-[var(--ink2)]">Nobody has joined this season yet.</p>;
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
            <th scope="col" className="w-12">#</th>
            <th scope="col">Player</th>
            <th scope="col" className="r">Net worth</th>
            <th scope="col" className="r">Cash</th>
            <th scope="col" className="r">At risk</th>
            <th scope="col" className="r">Bets W-L</th>
            <th scope="col" className="r">Bracket</th>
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
                  {mine && <span className="chip chip-navy ml-2">You</span>}
                </th>
                <td className="r font-semibold">{money(r.net_worth)}</td>
                <td className="r">{money(r.cash)}</td>
                <td className="r">{money(r.at_risk)}</td>
                <td className="r">{r.bets_won}-{r.bets_lost}</td>
                <td className="r">{money(r.bracket_points)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
