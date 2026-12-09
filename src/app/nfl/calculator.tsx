"use client";

import { useMemo, useState } from "react";
import { computeNflStandings } from "@/lib/nfl/standings";
import { teams, teamsById } from "@/lib/nfl/teams";
import type { Game, GamePick } from "@/lib/nfl/types";
import type { LeagueRules } from "@/lib/rules/types";
import type { Goal } from "@/lib/standings/goals";
import type { Rec } from "@/lib/standings/types";
import ConditionsPanel from "./conditions-panel";
import ScenarioPanel from "./scenario-panel";

const abbr = (id: string) => teamsById.get(id)?.abbr ?? "?";
const fmt = (r: Rec) => `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}`;
const pct = (n: number) => n.toFixed(3).replace(/^0/, "");
/**
 * Odds are rounded simulation results, so 0% / 100% are only shown as
 * final when the official clinch marker proves it: "e" = eliminated, x/y/z/* = clinched.
 */
const fmtOdds = (p: number | undefined, clincher: string | null | undefined) => {
  if (clincher === "e") return "Eliminated";
  if (clincher && ["x", "y", "z", "*"].includes(clincher)) return "Clinched";
  if (p === undefined) return "–";
  if (p < 0.05) return "<0.1%";
  if (p >= 99.95) return ">99.9%";
  return `${p.toFixed(1)}%`;
};

export default function Calculator({
  rules,
  games,
  clinchers,
  clincherLegend,
  odds,
  oddsAsOf,
}: {
  rules: LeagueRules;
  games: Game[];
  clinchers: Record<string, string | null>;
  clincherLegend: Record<string, string>;
  /** Current chance (0–100) to make the playoffs, by team id. */
  odds: Record<string, number>;
  oddsAsOf: string;
}) {
  // gameId → winner team id, or null for a tie. Missing = not played.
  const [picks, setPicks] = useState<Record<string, string | null>>({});
  const result = useMemo(() => {
    const pickList: GamePick[] = Object.entries(picks).map(([gameId, winnerTeamId]) => ({ gameId, winnerTeamId }));
    return computeNflStandings(rules, games, pickList);
  }, [rules, games, picks]);

  const remaining = games.filter((g) => g.status !== "FINAL");
  const weeks = [...new Set(remaining.map((g) => g.week))].sort((a, b) => a - b);
  const toggle = (gameId: string, value: string | null) =>
    setPicks((p) => {
      const next = { ...p };
      if (gameId in next && next[gameId] === value) delete next[gameId];
      else next[gameId] = value;
      return next;
    });
  const seeds = rules.postseason.seedsPerConference;
  const [teamId, setTeamId] = useState(() => [...teams].sort((a, b) => a.fullName.localeCompare(b.fullName))[0].id);
  const [goals, setGoals] = useState<Goal[]>(() => [{ teamId: teams.find((t) => t.abbr === "LAR")!.id, want: "make" }]);
  const [showRooting, setShowRooting] = useState(false);
  const seedOf = (id: string) => result.conferences.flatMap((c) => c.order).find((t) => t.teamId === id)!.seed;
  // Clicking a team adds it as a condition (the opposite of where it stands now) and focuses the rooting guide.
  const onTeamClick = (id: string) => {
    setTeamId(id);
    if (!goals.some((g) => g.teamId === id)) setGoals([...goals, { teamId: id, want: seedOf(id) <= seeds ? "miss" : "make" }]);
  };
  const teamLink = (id: string) => (
    <button
      className={`underline-offset-2 hover:underline ${goals.some((g) => g.teamId === id) ? "underline" : ""}`}
      title="Add as a condition"
      onClick={() => onTeamClick(id)}
    >
      {abbr(id)}
    </button>
  );

  return (
    <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <ConditionsPanel
          rules={rules}
          games={games}
          picks={picks}
          goals={goals}
          setGoals={setGoals}
          onApply={setPicks}
          clinchers={clinchers}
        />

        <div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showRooting} onChange={(e) => setShowRooting(e.target.checked)} />
            Show rooting guide (which games matter most for one team)
          </label>
          {showRooting && (
            <div className="mt-2">
              <ScenarioPanel
                rules={rules}
                games={games}
                picks={picks}
                teamId={teamId}
                onTeamChange={setTeamId}
                onApply={setPicks}
                onPick={(gameId, winner) => setPicks((p) => ({ ...p, [gameId]: winner }))}
              />
            </div>
          )}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {result.conferences.map((c) => (
            <section key={c.conference}>
              <h2 className="font-semibold">{c.conference}</h2>
              <table className="w-full">
                <thead className="text-left text-zinc-500">
                  <tr>
                    <th>#</th><th>Team</th><th title={`As of ${oddsAsOf}`}>Playoff %</th><th>W-L-T</th><th>Pct</th><th>Div</th><th>Conf</th><th>Tiebreak vs next</th>
                  </tr>
                </thead>
                <tbody>
                  {c.order.map((t) => {
                    const r = result.teams[t.teamId];
                    const cl = clinchers[t.teamId];
                    return (
                      <tr key={t.teamId} className={t.seed === seeds ? "border-b-2 border-zinc-400" : ""}>
                        <td>{t.seed}</td>
                        <td className={t.seed <= seeds ? "font-medium" : "text-zinc-500"}>
                          {teamLink(t.teamId)}
                          {cl && <span className="ml-1 text-xs text-zinc-500" title={clincherLegend[cl]}>{cl}</span>}
                        </td>
                        <td className={cl === "e" ? "text-zinc-400" : ""}>{fmtOdds(odds[t.teamId], cl)}</td>
                        <td>{fmt(r.overall)}</td>
                        <td>{pct(r.winPct)}</td>
                        <td>{fmt(r.divisionRec)}</td>
                        <td>{fmt(r.conferenceRec)}</td>
                        <td className="text-xs text-zinc-500">{t.decidedBy}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}
        </div>

        <section>
          <h2 className="font-semibold">Divisions</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {result.divisions.map((d) => (
              <div key={`${d.conference}-${d.division}`}>
                <h3 className="text-zinc-500">{d.conference} {d.division}</h3>
                <ol>
                  {d.order.map((t) => (
                    <li key={t.teamId}>
                      {teamLink(t.teamId)} {fmt(result.teams[t.teamId].overall)}
                      {t.decidedBy && <span className="text-xs text-zinc-500"> ({t.decidedBy})</span>}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        <p className="text-xs text-zinc-500">
          Playoff % is the current chance (as of {oddsAsOf}); it doesn&apos;t change with your picks. &quot;&lt;0.1%&quot; and
          &quot;&gt;99.9%&quot; mean rare but still possible; only official clinch markers make it Eliminated or Clinched. Click a
          team to add it as a condition.
        </p>
        <p className="text-xs text-zinc-500">
          Clinch markers are official, as of the snapshot: {Object.entries(clincherLegend).map(([k, v]) => `${k} = ${v}`).join(", ")}.
          Picked games have no score, so they don&apos;t change points-based tiebreakers.
        </p>
      </div>

      <aside>
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Remaining games</h2>
          <button className="text-xs underline" onClick={() => setPicks({})}>
            Clear {Object.keys(picks).length} picks
          </button>
        </div>
        {weeks.map((w) => (
          <div key={w} className="mt-3">
            <h3 className="text-zinc-500">Week {w}</h3>
            {remaining.filter((g) => g.week === w).map((g) => {
              const p = g.gameId in picks ? picks[g.gameId] : undefined;
              const btn = (value: string | null, label: string) => (
                <button
                  onClick={() => toggle(g.gameId, value)}
                  className={`rounded border px-2 ${p === value ? "bg-zinc-800 text-white" : ""}`}
                >
                  {label}
                </button>
              );
              return (
                <div key={g.gameId} className="flex items-center gap-1 py-0.5">
                  {btn(g.awayTeamId, abbr(g.awayTeamId))}
                  {rules.standings.tieValue !== null && btn(null, "tie")}
                  {btn(g.homeTeamId, `@${abbr(g.homeTeamId)}`)}
                </div>
              );
            })}
          </div>
        ))}
      </aside>
    </div>
  );
}
