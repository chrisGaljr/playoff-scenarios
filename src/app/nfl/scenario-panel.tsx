"use client";

import { useState } from "react";
import { analyzeNflTeam } from "@/lib/nfl/standings";
import { teams, teamsById } from "@/lib/nfl/teams";
import type { Game } from "@/lib/nfl/types";
import type { LeagueRules } from "@/lib/rules/types";
import type { TeamOutlook } from "@/lib/standings/scenarios";

const SIMS = 2000;
const abbr = (id: string | null) => (id ? (teamsById.get(id)?.abbr ?? "?") : "tie");
const pc = (x: number) => `${Math.round(x * 100)}%`;

export default function ScenarioPanel({
  rules,
  games,
  picks,
  teamId,
  onTeamChange,
  onApply,
  onPick,
}: {
  rules: LeagueRules;
  games: Game[];
  picks: Record<string, string | null>;
  teamId: string;
  onTeamChange: (teamId: string) => void;
  /** Replace all picks. */
  onApply: (picks: Record<string, string | null>) => void;
  /** Set one pick. */
  onPick: (gameId: string, winnerTeamId: string) => void;
}) {
  const [outlook, setOutlook] = useState<TeamOutlook | null>(null);
  const [ranWith, setRanWith] = useState<string>("");
  const [progress, setProgress] = useState<number | null>(null);

  const gameById = new Map(games.map((g) => [g.gameId, g]));
  const label = (gameId: string) => {
    const g = gameById.get(gameId)!;
    return `Wk ${g.week} ${abbr(g.awayTeamId)} @ ${abbr(g.homeTeamId)}`;
  };
  const key = JSON.stringify([teamId, picks]);
  const stale = outlook !== null && ranWith !== key;

  async function run() {
    setProgress(0);
    const list = Object.entries(picks).map(([gameId, winnerTeamId]) => ({ gameId, winnerTeamId }));
    const o = await analyzeNflTeam(rules, games, list, teamId, { sims: SIMS, onProgress: setProgress });
    setOutlook(o);
    setRanWith(key);
    setProgress(null);
  }

  const name = teamsById.get(teamId)?.fullName ?? "";
  const o = outlook;

  return (
    <section className="rounded border border-zinc-300 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Rooting guide for:</span>
        <select className="rounded border px-1" value={teamId} onChange={(e) => onTeamChange(e.target.value)}>
          {[...teams].sort((a, b) => a.fullName.localeCompare(b.fullName)).map((t) => (
            <option key={t.id} value={t.id}>{t.fullName}</option>
          ))}
        </select>
        <button className="rounded bg-zinc-800 px-2 py-0.5 text-white disabled:opacity-50" disabled={progress !== null} onClick={run}>
          How can they make the playoffs?
        </button>
        {progress !== null && <span className="text-zinc-500">Simulating… {pc(progress)}</span>}
        {stale && progress === null && <span className="text-amber-700">Team or picks changed. Run again to update.</span>}
      </div>

      {o && (
        <div className="mt-3 space-y-3">
          <p>
            <b>{teamsById.get(o.teamId)?.fullName}</b> make the playoffs in <b>{pc(o.playoffPct)}</b> of {o.sims.toLocaleString()} simulations
            {o.ifWinsOutPct !== null && <> and in <b>{pc(o.ifWinsOutPct)}</b> if they win out</>}.
            <span className="text-zinc-500"> Games without a pick are coin flips; your picks stay fixed.</span>
          </p>

          {o.path ? (
            <div>
              <div className="flex items-center gap-2">
                <b>Toughest path in found</b>
                <span className="text-zinc-500">(finishes as the {o.path.seed} seed)</span>
                <button
                  className="rounded border px-2"
                  onClick={() => onApply({ ...picks, ...Object.fromEntries(o.path!.picks.map((p) => [p.gameId, p.winnerTeamId])) })}
                >
                  Apply this path to the tables
                </button>
              </div>
              <p className="text-zinc-500">
                As many {abbr(o.teamId)} losses and unhelpful results as they can afford. These results are needed in this path
                (flipping any one knocks them out):
              </p>
              <ul className="list-disc pl-5">
                {o.path.required.map((r) => (
                  <li key={r.gameId}>
                    <b>{abbr(r.winnerTeamId)}</b> win ({label(r.gameId)})
                  </li>
                ))}
                {!o.path.required.length && <li>No single result is required.</li>}
              </ul>
            </div>
          ) : (
            <p>
              <b>No path in found</b> in {o.sims.toLocaleString()} simulations{o.playoffPct === 0 ? ". They are very likely eliminated" : ""}.
            </p>
          )}

          <div>
            <b>Rooting guide</b> <span className="text-zinc-500">(biggest swings; click to pick that result)</span>
            <table className="mt-1">
              <thead className="text-left text-zinc-500">
                <tr><th className="pr-3">Root for</th><th className="pr-3">Game</th><th className="pr-3">Chance if they win</th><th>…if they lose</th></tr>
              </thead>
              <tbody>
                {o.rooting.slice(0, 12).map((r) => (
                  <tr key={r.gameId} className="cursor-pointer hover:bg-zinc-100" onClick={() => onPick(r.gameId, r.rootFor)}>
                    <td className="pr-3 font-medium">{abbr(r.rootFor)}</td>
                    <td className="pr-3">{label(r.gameId)}</td>
                    <td className="pr-3">{pc(r.pctIfRootForWins)}</td>
                    <td>{pc(r.pctIfRootForLoses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!o && progress === null && <p className="mt-2 text-zinc-500">Pick a team (or click one in the tables) and press the button. {name && `Selected: ${name}.`}</p>}
    </section>
  );
}
