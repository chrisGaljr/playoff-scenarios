"use client";

import { useState } from "react";
import { findNflScenario } from "@/lib/nfl/standings";
import { teams, teamsById } from "@/lib/nfl/teams";
import type { Game } from "@/lib/nfl/types";
import type { LeagueRules } from "@/lib/rules/types";
import type { Goal, GoalResult } from "@/lib/standings/goals";
import { useDictionary, useLocale } from "@/i18n/client";
import { count } from "@/lib/format";
import { Select, TeamSelect } from "./select";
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
  const n = useDictionary().nfl;
  const locale = useLocale();
  const abbr = (id: string | null) => (id ? (teamsById.get(id)?.abbr ?? "?") : n.tieAbbr);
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
  const whyText = (r: Extract<GoalResult, { status: "impossible" }>) => {
    const w = r.why;
    switch (w.code) {
      case "noGoals":
        return n.impossible.noGoals();
      case "noDivisionNoWildcard":
        return n.impossible.noDivisionNoWildcard(name(w.teamId), w.wildcards);
      case "tooManyAhead":
        return n.impossible.tooManyAhead(name(w.teamId), w.ahead);
      case "divisionNeedsWinner":
        return n.impossible.divisionNeedsWinner(w.division, w.teamIds.map(name).join(", "));
      default:
        return n.impossible[w.code](name(w.teamId));
    }
  };

  return (
    <section id="scenario" className="card flex flex-col gap-3.5 p-[18px]" aria-label={n.isItPossible}>
      <div className="flex flex-col gap-2">
        <div className="eyebrow">{n.isItPossible}</div>
        <h2 className="sec">{n.scenarioCheck}</h2>
      </div>
      <p className="m-0 text-[12.5px] text-[var(--ink2)]">{n.scenarioIntro}</p>

      <div className="flex flex-col gap-2">
        {goals.map((g, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <TeamSelect className="min-w-0 flex-1" label={n.team} value={g.teamId} onChange={(teamId) => update(i, { teamId })} />
            <Select
              className="w-[104px] flex-none"
              label={n.outcome}
              value={g.want}
              onChange={(want) => update(i, { want })}
              options={[
                { value: "make", label: n.make, tone: "up" },
                { value: "miss", label: n.miss, tone: "down" },
              ]}
            />
            <button className="ic" onClick={() => setGoals(goals.filter((_, k) => k !== i))} aria-label={n.removeCondition(name(g.teamId))}>
              ✕
            </button>
          </div>
        ))}
        <button className="btn btn-ghost self-start" onClick={add}>{n.addCondition}</button>
      </div>

      <button className="btn btn-primary w-full" disabled={progress !== null || !goals.length} onClick={check}>
        {progress !== null ? n.searching(Math.round(progress * 100)) : n.checkPossible}
      </button>
      {stale && progress === null && (
        <p className="m-0 text-[12.5px] font-semibold text-[var(--hl-ink)]">{n.conditionsChanged}</p>
      )}

      {result && progress === null && (
        <>
          {result.status === "possible" && (
            <div className="flex flex-col gap-2.5 rounded-lg bg-[var(--up-tint)] p-3.5">
              <div className="flex items-center gap-2 text-[var(--up-ink)]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 12l5 5L20 6" />
                </svg>
                <span className="disp text-xl">{n.possible}</span>
              </div>
              <p className="m-0 text-[13px]">
                {n.onePath}{" "}
                {Object.entries(result.seeds).map(([id, seed], k) => (
                  <span key={id}>
                    {k > 0 && "; "}
                    <b>{name(id)}</b> {n.finish} {seed <= seeds ? <b>{n.finishSeed(seed)}</b> : n.finishOut(seed)}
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
                      <span className="text-[var(--ink3)]">{n.wk(g.week)}</span> ·{" "}
                      {p.winnerTeamId === null ? (
                        <>{n.tieResult(abbr(g.awayTeamId), abbr(g.homeTeamId))}</>
                      ) : (
                        <>
                          <b className="text-[var(--ink)]">{abbr(p.winnerTeamId)}</b>
                          {n.beat(abbr(p.winnerTeamId === g.homeTeamId ? g.awayTeamId : g.homeTeamId))}
                        </>
                      )}
                      {p.gameId in picks && <span className="text-[var(--ink3)]">{n.yourPick}</span>}
                    </li>
                  ))}
              </ol>
              {!showAll && <p className="m-0 text-xs text-[var(--ink3)]">{n.showingGoalGames}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  className="btn btn-hl"
                  onClick={() => onApply(Object.fromEntries(result.picks.map((p) => [p.gameId, p.winnerTeamId])))}
                >
                  {n.applyToTables}
                </button>
                <button className="lnk text-[12.5px]" onClick={() => setShowAll((s) => !s)}>
                  {showAll ? n.onlyMyTeams : n.allResults(result.picks.length)}
                </button>
              </div>
            </div>
          )}
          {result.status === "impossible" && (
            <div className="flex flex-col gap-2 rounded-lg bg-[var(--down-tint)] p-3.5">
              <span className="disp text-xl text-[var(--down-ink)]">{n.notPossible}</span>
              <p className="m-0 text-[13px]">{whyText(result)}</p>
            </div>
          )}
          {result.status === "notFound" && (
            <div className="flex flex-col gap-2 rounded-lg bg-[var(--hl-tint)] p-3.5">
              <span className="disp text-xl text-[var(--hl-ink)]">{n.noScenario}</span>
              <p className="m-0 text-[13px]">{n.nothingAfter(count(result.tries, locale))}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
