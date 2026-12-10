"use client";

import { useState } from "react";
import { findNflScenario } from "@/lib/nfl/standings";
import { teams, teamsById } from "@/lib/nfl/teams";
import type { Game } from "@/lib/nfl/types";
import type { LeagueRules } from "@/lib/rules/types";
import type { Goal, GoalResult } from "@/lib/standings/goals";
import { Select, TeamSelect } from "./select";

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
    <section id="scenario" className="card flex flex-col gap-3.5 p-[18px]" aria-label="Is it possible">
      <div className="flex flex-col gap-2">
        <div className="eyebrow">Is it possible?</div>
        <h2 className="sec">Scenario check</h2>
      </div>
      <p className="m-0 text-[12.5px] text-[var(--ink2)]">
        Combine any number of make / miss conditions, e.g. Packers make the playoffs and Lions miss. Your picks stay fixed.
      </p>

      <div className="flex flex-col gap-2">
        {goals.map((g, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <TeamSelect className="min-w-0 flex-1" label="Team" value={g.teamId} onChange={(teamId) => update(i, { teamId })} />
            <Select
              className="w-[104px] flex-none"
              label="Outcome"
              value={g.want}
              onChange={(want) => update(i, { want })}
              options={[
                { value: "make", label: "Make", tone: "up" },
                { value: "miss", label: "Miss", tone: "down" },
              ]}
            />
            <button className="ic" onClick={() => setGoals(goals.filter((_, k) => k !== i))} aria-label={`Remove ${name(g.teamId)} condition`}>
              ✕
            </button>
          </div>
        ))}
        <button className="btn btn-ghost self-start" onClick={add}>+ Add condition</button>
      </div>

      <button className="btn btn-primary w-full" disabled={progress !== null || !goals.length} onClick={check}>
        {progress !== null ? `Searching… ${Math.round(progress * 100)}%` : "Check if possible"}
      </button>
      {stale && progress === null && (
        <p className="m-0 text-[12.5px] font-semibold text-[var(--hl-ink)]">Conditions or picks changed. Check again.</p>
      )}

      {result && progress === null && (
        <>
          {result.status === "possible" && (
            <div className="flex flex-col gap-2.5 rounded-lg bg-[var(--up-tint)] p-3.5">
              <div className="flex items-center gap-2 text-[var(--up-ink)]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 12l5 5L20 6" />
                </svg>
                <span className="disp text-xl">Possible</span>
              </div>
              <p className="m-0 text-[13px]">
                One proven path:{" "}
                {Object.entries(result.seeds).map(([id, seed], k) => (
                  <span key={id}>
                    {k > 0 && "; "}
                    <b>{name(id)}</b> finish {seed <= seeds ? <>as the <b>{seed} seed</b></> : `${seed}th in the conference, out`}
                  </span>
                ))}
                .
              </p>
              <ol className="m-0 flex list-none flex-col gap-1 p-0 text-[12.5px] tabular-nums text-[var(--ink2)]">
                {result.picks
                  .map((p) => ({ p, g: gameById.get(p.gameId)! }))
                  .filter(({ g }) => showAll || goalTeams.has(g.homeTeamId) || goalTeams.has(g.awayTeamId))
                  .sort((a, b) => a.g.week - b.g.week)
                  .map(({ p, g }) => (
                    <li key={p.gameId}>
                      <span className="text-[var(--ink3)]">Wk {g.week}</span> ·{" "}
                      {p.winnerTeamId === null ? (
                        <>{abbr(g.awayTeamId)} tie {abbr(g.homeTeamId)}</>
                      ) : (
                        <>
                          <b className="text-[var(--ink)]">{abbr(p.winnerTeamId)}</b> beat{" "}
                          {abbr(p.winnerTeamId === g.homeTeamId ? g.awayTeamId : g.homeTeamId)}
                        </>
                      )}
                      {p.gameId in picks && <span className="text-[var(--ink3)]"> (your pick)</span>}
                    </li>
                  ))}
              </ol>
              {!showAll && <p className="m-0 text-xs text-[var(--ink3)]">Showing games of the teams in your conditions.</p>}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  className="btn btn-hl"
                  onClick={() => onApply(Object.fromEntries(result.picks.map((p) => [p.gameId, p.winnerTeamId])))}
                >
                  Apply to tables
                </button>
                <button className="lnk text-[12.5px]" onClick={() => setShowAll((s) => !s)}>
                  {showAll ? "Only my teams' games" : `All ${result.picks.length} results`}
                </button>
              </div>
            </div>
          )}
          {result.status === "impossible" && (
            <div className="flex flex-col gap-2 rounded-lg bg-[var(--down-tint)] p-3.5">
              <span className="disp text-xl text-[var(--down-ink)]">Not possible</span>
              <p className="m-0 text-[13px]">{result.reason}</p>
            </div>
          )}
          {result.status === "notFound" && (
            <div className="flex flex-col gap-2 rounded-lg bg-[var(--hl-tint)] p-3.5">
              <span className="disp text-xl text-[var(--hl-ink)]">No scenario found</span>
              <p className="m-0 text-[13px]">
                Nothing after {result.tries.toLocaleString()} tries. It&apos;s very likely impossible, but not proven.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
