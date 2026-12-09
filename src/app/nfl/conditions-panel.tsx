"use client";

import { useState } from "react";
import { findNflScenario } from "@/lib/nfl/standings";
import { teams, teamsById } from "@/lib/nfl/teams";
import type { Game } from "@/lib/nfl/types";
import type { LeagueRules } from "@/lib/rules/types";
import type { Goal, GoalResult } from "@/lib/standings/goals";

const abbr = (id: string | null) => (id ? (teamsById.get(id)?.abbr ?? "?") : "tie");
const sortedTeams = [...teams].sort((a, b) => a.fullName.localeCompare(b.fullName));

export default function ConditionsPanel({
  rules,
  games,
  picks,
  goals,
  setGoals,
  onApply,
  clinchers,
}: {
  rules: LeagueRules;
  games: Game[];
  picks: Record<string, string | null>;
  goals: Goal[];
  setGoals: (g: Goal[]) => void;
  onApply: (picks: Record<string, string | null>) => void;
  /** Official clinch markers by team id: "e" = eliminated, x/y/z/* = clinched. */
  clinchers: Record<string, string | null>;
}) {
  const [result, setResult] = useState<GoalResult | null>(null);
  const [ranWith, setRanWith] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  const key = JSON.stringify([goals, picks]);
  const stale = result !== null && ranWith !== key;
  const seeds = rules.postseason.seedsPerConference;
  const gameById = new Map(games.map((g) => [g.gameId, g]));

  const update = (i: number, patch: Partial<Goal>) => setGoals(goals.map((g, k) => (k === i ? { ...g, ...patch } : g)));
  const add = () => {
    const used = new Set(goals.map((g) => g.teamId));
    const next = sortedTeams.find((t) => !used.has(t.id));
    if (next) setGoals([...goals, { teamId: next.id, want: "make" }]);
  };

  async function check() {
    setProgress(0);
    setShowAll(false);
    const list = Object.entries(picks).map(([gameId, winnerTeamId]) => ({ gameId, winnerTeamId }));
    const marked = (codes: string[]) => Object.keys(clinchers).filter((id) => codes.includes(clinchers[id] ?? ""));
    const r = await findNflScenario(rules, games, list, goals, {
      budget: 10000,
      onProgress: setProgress,
      eliminated: marked(["e"]),
      clinched: marked(["x", "y", "z", "*"]),
    });
    setResult(r);
    setRanWith(key);
    setProgress(null);
  }

  const goalTeams = new Set(goals.map((g) => g.teamId));
  const name = (id: string) => teamsById.get(id)?.name ?? id;

  return (
    <section className="rounded border border-zinc-300 p-3">
      <h2 className="font-semibold">Is it possible?</h2>
      <p className="text-zinc-500">
        Combine conditions, e.g. Packers make the playoffs and Lions miss. Your picks in the game list stay fixed.
      </p>

      <div className="mt-2 space-y-1">
        {goals.map((g, i) => (
          <div key={i} className="flex items-center gap-2">
            <select className="rounded border px-1" value={g.teamId} onChange={(e) => update(i, { teamId: e.target.value })}>
              {sortedTeams.map((t) => (
                <option key={t.id} value={t.id}>{t.fullName}</option>
              ))}
            </select>
            <select className="rounded border px-1" value={g.want} onChange={(e) => update(i, { want: e.target.value as Goal["want"] })}>
              <option value="make">make the playoffs</option>
              <option value="miss">miss the playoffs</option>
            </select>
            <button className="px-1 text-zinc-500 hover:text-black" onClick={() => setGoals(goals.filter((_, k) => k !== i))} aria-label="Remove condition">
              ×
            </button>
          </div>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button className="rounded border px-2" onClick={add}>+ Add condition</button>
        <button
          className="rounded bg-zinc-800 px-2 py-0.5 text-white disabled:opacity-50"
          disabled={progress !== null || !goals.length}
          onClick={check}
        >
          Check if possible
        </button>
        {progress !== null && <span className="text-zinc-500">Searching… {Math.round(progress * 100)}%</span>}
        {stale && progress === null && <span className="text-amber-700">Conditions or picks changed. Check again.</span>}
      </div>

      {result && progress === null && (
        <div className="mt-3">
          {result.status === "possible" && (
            <>
              <p>
                <b className="text-green-700">Possible.</b> One scenario:{" "}
                {Object.entries(result.seeds).map(([id, seed], k) => (
                  <span key={id}>
                    {k > 0 && ", "}
                    {name(id)} finish {seed <= seeds ? `as the ${seed} seed` : `${seed}th in the conference (out)`}
                  </span>
                ))}
                .
              </p>
              <div className="mt-1 flex gap-2">
                <button
                  className="rounded border px-2"
                  onClick={() => onApply(Object.fromEntries(result.picks.map((p) => [p.gameId, p.winnerTeamId])))}
                >
                  Apply this scenario to the tables
                </button>
                <button className="text-xs underline" onClick={() => setShowAll((s) => !s)}>
                  {showAll ? "Hide" : "Show"} all {result.picks.length} results
                </button>
              </div>
              <ul className="mt-2 columns-1 text-xs sm:columns-2 lg:columns-3">
                {result.picks
                  .map((p) => ({ p, g: gameById.get(p.gameId)! }))
                  .filter(({ g }) => showAll || goalTeams.has(g.homeTeamId) || goalTeams.has(g.awayTeamId))
                  .sort((a, b) => a.g.week - b.g.week)
                  .map(({ p, g }) => (
                    <li key={p.gameId}>
                      Wk {g.week}:{" "}
                      {p.winnerTeamId === null ? (
                        <>{abbr(g.awayTeamId)} tie {abbr(g.homeTeamId)}</>
                      ) : (
                        <>
                          <b>{abbr(p.winnerTeamId)}</b> beat {abbr(p.winnerTeamId === g.homeTeamId ? g.awayTeamId : g.homeTeamId)}
                        </>
                      )}
                      {p.gameId in picks && <span className="text-zinc-500"> (your pick)</span>}
                    </li>
                  ))}
              </ul>
              {!showAll && <p className="text-xs text-zinc-500">Showing games of the teams in your conditions.</p>}
            </>
          )}
          {result.status === "impossible" && (
            <p>
              <b className="text-red-700">Not possible.</b> {result.reason}
            </p>
          )}
          {result.status === "notFound" && (
            <p>
              <b className="text-amber-700">No scenario found</b> after {result.tries.toLocaleString()} tries. It&apos;s very likely
              impossible, but not proven.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
