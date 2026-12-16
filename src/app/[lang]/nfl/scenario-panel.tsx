"use client";

import { useState } from "react";
import { analyzeNflTeam } from "@/lib/nfl/standings";
import { teamsById } from "@/lib/nfl/teams";
import type { Game } from "@/lib/nfl/types";
import type { LeagueRules } from "@/lib/rules/types";
import type { TeamOutlook } from "@/lib/standings/scenarios";
import { useDictionary, useLocale } from "@/i18n/client";
import { count } from "@/lib/format";
import { TeamSelect } from "./select";
import { colorOf } from "./team-colors";

const SIMS = 2000;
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
  const n = useDictionary().nfl;
  const locale = useLocale();
  const abbr = (id: string | null) => (id ? (teamsById.get(id)?.abbr ?? "?") : n.tieAbbr);
  const [outlook, setOutlook] = useState<TeamOutlook | null>(null);
  const [ranWith, setRanWith] = useState<string>("");
  const [progress, setProgress] = useState<number | null>(null);

  const gameById = new Map(games.map((g) => [g.gameId, g]));
  const label = (gameId: string) => {
    const g = gameById.get(gameId)!;
    return `${n.wk(g.week)} ${abbr(g.awayTeamId)} @ ${abbr(g.homeTeamId)}`;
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

  const team = teamsById.get(teamId);
  const o = outlook;
  const oTeam = o ? teamsById.get(o.teamId) : undefined;

  return (
    <section id="rooting" className="card flex flex-col gap-3.5 p-[18px]" aria-label={n.rootingGuide}>
      <div className="flex flex-col gap-2">
        <div className="eyebrow">{n.rootingGuide}</div>
        <h2 className="sec">{team ? n.pathOf(team.name) : n.pathIn}</h2>
      </div>
      <TeamSelect label={n.team} value={teamId} onChange={onTeamChange} />
      <button className="btn btn-primary w-full" disabled={progress !== null} onClick={run}>
        {progress !== null ? n.simulating(pc(progress)) : n.howCanThey}
      </button>
      {stale && progress === null && (
        <p className="m-0 text-[12.5px] font-semibold text-[var(--hl-ink)]">{n.teamChanged}</p>
      )}

      {o && oTeam && (
        <>
          <div className="flex items-center gap-3 rounded-lg border border-[var(--line)] bg-[var(--panel2)] p-3">
            <span className="h-11 w-1 flex-none rounded-sm" style={{ background: colorOf(oTeam.abbr) }} />
            <div className="flex flex-1 flex-col gap-1">
              <span className="text-xs text-[var(--ink3)]">{oTeam.fullName}</span>
              <span className="flex items-baseline gap-2">
                <span className="disp text-[38px]">{pc(o.playoffPct)}</span>
                <span className="text-[12.5px] text-[var(--ink2)]">{n.playoffChance}</span>
              </span>
            </div>
            {o.ifWinsOutPct !== null && <span className="chip chip-up">{n.ifWinOut(pc(o.ifWinsOutPct))}</span>}
          </div>
          <p className="m-0 text-[12.5px] text-[var(--ink2)]">{n.fromSims(count(o.sims, locale))}</p>

          {o.path ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="disp text-[17px]">{n.toughestPath}</span>
                <span className="text-[12.5px] text-[var(--ink3)]">{n.finishesAs(o.path.seed)}</span>
              </div>
              <p className="m-0 text-[12.5px] text-[var(--ink2)]">{n.toughestExplainer(abbr(o.teamId))}</p>
              <ol className="m-0 flex list-none flex-col gap-1 p-0 text-[12.5px] tabular-nums text-[var(--ink2)]">
                {o.path.required.map((r) => (
                  <li key={r.gameId}>
                    <b className="text-[var(--ink)]">{abbr(r.winnerTeamId)}</b> {n.win} · {label(r.gameId)}
                  </li>
                ))}
                {!o.path.required.length && <li>{n.noneRequired}</li>}
              </ol>
              <button
                className="btn btn-hl self-start"
                onClick={() => onApply({ ...picks, ...Object.fromEntries(o.path!.picks.map((p) => [p.gameId, p.winnerTeamId])) })}
              >
                {n.applyPath}
              </button>
            </div>
          ) : (
            <p className="m-0 text-[13px]">
              <b>{n.noPathFound}</b>
              {n.inSims(count(o.sims, locale))}
              {o.playoffPct === 0 ? n.likelyEliminated : ""}.
            </p>
          )}

          <p className="m-0 text-[12.5px] text-[var(--ink2)]">{n.biggestSwings}</p>
          <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
            <table className="t !min-w-[280px] text-[13px]">
              <thead>
                <tr>
                  <th scope="col" style={{ width: "24%" }}>{n.rootFor}</th>
                  <th scope="col" style={{ width: "36%" }}>{n.game}</th>
                  <th scope="col" className="r" style={{ width: "20%" }}>{n.winCol}</th>
                  <th scope="col" className="r" style={{ width: "20%" }}>{n.loseCol}</th>
                </tr>
              </thead>
              <tbody>
                {o.rooting.slice(0, 12).map((r) => (
                  <tr key={r.gameId} className="cursor-pointer" onClick={() => onPick(r.gameId, r.rootFor)}>
                    <th scope="row"><span className="disp text-base">{abbr(r.rootFor)}</span></th>
                    <td className="text-[var(--ink2)]">{label(r.gameId)}</td>
                    <td className="r font-bold text-[var(--up-ink)]">{pc(r.pctIfRootForWins)}</td>
                    <td className="r font-bold text-[var(--down-ink)]">{pc(r.pctIfRootForLoses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {!o && progress === null && (
        <p className="m-0 text-[12.5px] text-[var(--ink3)]">{n.pickTeamFirst}</p>
      )}
    </section>
  );
}
