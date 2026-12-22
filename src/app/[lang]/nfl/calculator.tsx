"use client";

import { useMemo, useState } from "react";
import { computeNflStandings } from "@/lib/nfl/standings";
import { teamsByAbbr, teamsById } from "@/lib/nfl/teams";
import type { Game, GamePick } from "@/lib/nfl/types";
import type { LeagueRules } from "@/lib/rules/types";
import type { Goal } from "@/lib/standings/goals";
import type { Rec, SeededTeam } from "@/lib/standings/types";
import { useDictionary, useLocale } from "@/i18n/client";
import { intlLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import ConditionsPanel from "./conditions-panel";
import ScenarioPanel from "./scenario-panel";
import { colorOf } from "./team-colors";

const abbr = (id: string) => teamsById.get(id)?.abbr ?? "?";
const fmt = (r: Rec) => `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}`;
const pct = (n: number) => n.toFixed(3).replace(/^0/, "");
const pct1 = (n: number, locale: Locale) =>
  n.toLocaleString(intlLocale[locale], { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/**
 * Odds are rounded simulation results, so 0% / 100% are only shown as
 * final when the official clinch marker proves it: "e" = eliminated, x/y/z/* = clinched.
 */
const fmtOdds = (p: number | undefined, clincher: string | null | undefined, t: Dictionary, locale: Locale) => {
  if (clincher === "e") return t.nfl.eliminated;
  if (clincher && ["x", "y", "z", "*"].includes(clincher)) return t.nfl.clinched;
  if (p === undefined) return "–";
  if (p < 0.05) return `<${pct1(0.1, locale)}%`;
  if (p >= 99.95) return `>${pct1(99.9, locale)}%`;
  return `${pct1(p, locale)}%`;
};

type ConfView = "AFC" | "NFC" | "ALL";

export default function Calculator({
  rules,
  games,
  season,
  throughWeek,
  clinchers,
  clincherLegend,
  odds,
  oddsAsOf,
}: {
  rules: LeagueRules;
  games: Game[];
  season: number;
  throughWeek: number;
  clinchers: Record<string, string | null>;
  clincherLegend: Record<string, string>;
  /** Current chance (0–100) to make the playoffs, by team id. */
  odds: Record<string, number>;
  oddsAsOf: string;
}) {
  const t = useDictionary();
  const n = t.nfl;
  const locale = useLocale();
  const odd = (p: number | undefined, clincher: string | null | undefined) => fmtOdds(p, clincher, t, locale);
  // gameId → winner team id, or null for a tie. Missing = not played.
  const [picks, setPicks] = useState<Record<string, string | null>>({});
  const result = useMemo(() => {
    const pickList: GamePick[] = Object.entries(picks).map(([gameId, winnerTeamId]) => ({ gameId, winnerTeamId }));
    return computeNflStandings(rules, games, pickList);
  }, [rules, games, picks]);

  const remaining = games.filter((g) => g.status !== "FINAL");
  const weeks = [...new Set(remaining.map((g) => g.week))].sort((a, b) => a - b);
  const [week, setWeek] = useState(weeks[0]);
  const [conf, setConf] = useState<ConfView>("ALL");
  const toggle = (gameId: string, value: string | null) =>
    setPicks((p) => {
      const next = { ...p };
      if (gameId in next && next[gameId] === value) delete next[gameId];
      else next[gameId] = value;
      return next;
    });
  const seeds = rules.postseason.seedsPerConference;
  // Seattle is the starting team for both the scenario check and the rooting guide.
  const defaultTeamId = teamsByAbbr.get("SEA")!.id;
  const [teamId, setTeamId] = useState(defaultTeamId);
  const [goals, setGoals] = useState<Goal[]>(() => [{ teamId: defaultTeamId, want: "make" }]);
  const seedOf = (id: string) => result.conferences.flatMap((c) => c.order).find((t) => t.teamId === id)!.seed;
  // Clicking a team adds it as a condition (the opposite of where it stands now) and focuses the rooting guide.
  const onTeamClick = (id: string) => {
    setTeamId(id);
    if (!goals.some((g) => g.teamId === id)) setGoals([...goals, { teamId: id, want: seedOf(id) <= seeds ? "miss" : "make" }]);
  };
  const teamBtn = (id: string, className = "") => (
    <button
      className={`team-btn ${className}`}
      data-goal={goals.some((g) => g.teamId === id)}
      title={n.addAsCondition}
      onClick={() => onTeamClick(id)}
    >
      {abbr(id)}
    </button>
  );

  const tierKind = (seed: number) => rules.postseason.tiers.find((t) => seed >= t.seeds[0] && seed <= t.seeds[1])?.kind;
  const chip = (t: SeededTeam) => {
    if (tierKind(t.seed) === "bye") return <span className="chip chip-hl">{n.chipBye}</span>;
    if (t.divisionWinner) return <span className="chip chip-navy">{n.chipDiv}</span>;
    if (t.seed <= seeds) return <span className="chip chip-plain">{n.chipWc}</span>;
    return null;
  };

  const shown = result.conferences.filter((c) => conf === "ALL" || c.conference === conf);
  const pickCount = Object.keys(picks).length;
  const firstWeek = weeks[0];
  const lastWeek = weeks[weeks.length - 1];

  // The bubble: last seed in vs first seed out, in the chosen conference (NFC when showing both).
  const bubbleConf = result.conferences.find((c) => c.conference === (conf === "AFC" ? "AFC" : "NFC"))!;
  const lastIn = bubbleConf.order[seeds - 1];
  const firstOut = bubbleConf.order[seeds];
  const recIn = fmt(result.teams[lastIn.teamId].overall);
  const recOut = fmt(result.teams[firstOut.teamId].overall);

  const statRows = (c: (typeof result.conferences)[number]) =>
    c.order.map((t) => {
      const r = result.teams[t.teamId];
      const cl = clinchers[t.teamId];
      const team = teamsById.get(t.teamId)!;
      const isIn = t.seed <= seeds;
      const note = [team.division, t.decidedBy && n.tiebreak(t.decidedBy)].filter(Boolean).join(" · ");
      const p = odds[t.teamId];
      return (
        <tr key={t.teamId}>
          <td>
            <span className={!isIn ? "badge out" : tierKind(t.seed) === "bye" ? "badge hl" : "badge"}>{t.seed}</span>
          </td>
          <th scope="row">
            <div className="flex items-center gap-2.5">
              <span
                className="w-1 flex-none rounded-sm"
                style={{ height: isIn ? 30 : 24, background: colorOf(team.abbr), opacity: isIn ? 1 : 0.75 }}
              />
              {teamBtn(t.teamId, `disp w-[38px] flex-none ${isIn ? "text-lg" : "text-[17px] text-[var(--ink2)]"}`)}
              <span className="flex min-w-0 flex-col">
                <span className={`flex items-center gap-1.5 ${isIn ? "text-[13.5px] font-semibold" : "text-[13px] font-medium text-[var(--ink2)]"}`}>
                  {team.fullName} {chip(t)}
                  {cl && (
                    <span className="text-[11px] text-[var(--ink3)]" title={clincherLegend[cl]}>
                      {cl}
                    </span>
                  )}
                </span>
                <span className="text-[11.5px] text-[var(--ink3)]">{note}</span>
              </span>
            </div>
          </th>
          <td className={`r ${isIn ? "font-bold" : "font-semibold text-[var(--ink2)]"}`}>{fmt(r.overall)}</td>
          <td className={`r ${isIn ? "" : "text-[var(--ink2)]"}`}>{pct(r.winPct)}</td>
          <td className={`r ${isIn ? "text-[var(--ink2)]" : "text-[var(--ink3)]"}`}>{fmt(r.divisionRec)}</td>
          <td className={`r ${isIn ? "text-[var(--ink2)]" : "text-[var(--ink3)]"}`}>{fmt(r.conferenceRec)}</td>
          <td>
            <div className="flex items-center gap-2.5">
              <div className="bar">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.max(p ?? 0, 0.5)}%`,
                    background: !isIn ? "var(--ink3)" : tierKind(t.seed) === "bye" ? "var(--hl)" : "var(--primary)",
                  }}
                />
              </div>
              <span className={`w-[70px] text-right text-[12.5px] font-semibold ${cl === "e" || !isIn ? "text-[var(--ink2)]" : ""}`}>
                {odd(p, cl)}
              </span>
            </div>
          </td>
        </tr>
      );
    });

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-wrap items-start gap-6 p-6">
      {/* LEFT SIDEBAR */}
      <aside className="flex min-w-0 flex-[1_1_250px] flex-col gap-4">
        <div className="eyebrow">{n.tools}</div>
        <nav aria-label={n.tools} className="flex flex-col gap-2">
          <a className="lc primary" href="#slate">
            <span>{n.pickWeek(firstWeek)}</span>
            <span aria-hidden="true">→</span>
          </a>
          <a className="lc" href="#scenario">
            <span>{n.isItPossible}</span>
            <span aria-hidden="true">→</span>
          </a>
          <a className="lc" href="#rooting">
            <span>{n.rootingGuide}</span>
            <span aria-hidden="true">→</span>
          </a>
          <a className="lc" href="#divisions">
            <span>{n.divisionRaces}</span>
            <span aria-hidden="true">→</span>
          </a>
        </nav>

        <div className="card flex flex-col gap-3 p-4">
          <div className="eyebrow">{n.yourPicks}</div>
          <div className="flex items-baseline gap-2">
            <span className="disp text-[44px]">{pickCount}</span>
            <span className="text-[13px] text-[var(--ink2)]">{n.ofRemaining(remaining.length)}</span>
          </div>
          <div className="bar flex-none">
            <div
              className="h-full bg-[var(--primary)] transition-[width] duration-200"
              style={{ width: `${remaining.length ? Math.round((pickCount / remaining.length) * 100) : 0}%` }}
            />
          </div>
          <p className="m-0 text-[12.5px] text-[var(--ink2)]">{n.picksExplainer}</p>
          <button className="btn btn-ghost" onClick={() => setPicks({})}>
            {n.clearPicks}
          </button>
        </div>

        <div className="card flex flex-col gap-2.5 p-4">
          <div className="eyebrow">{n.data}</div>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
            <dt className="text-[var(--ink3)]">{n.snapshotLabel}</dt>
            <dd className="m-0">{n.seasonValue(season)}</dd>
            <dt className="text-[var(--ink3)]">{n.finalLabel}</dt>
            <dd className="m-0">{n.weeksRange(1, throughWeek)}</dd>
            {weeks.length > 0 && (
              <>
                <dt className="text-[var(--ink3)]">{n.leftLabel}</dt>
                <dd className="m-0">{n.weeksRange(firstWeek, lastWeek)}</dd>
              </>
            )}
            <dt className="text-[var(--ink3)]">{n.oddsLabel}</dt>
            <dd className="m-0">{n.asOf(oddsAsOf)}</dd>
            <dt className="text-[var(--ink3)]">{n.rulesLabel}</dt>
            <dd className="m-0">nfl.json · {n.seedsCount(seeds)}</dd>
          </dl>
          <p className="m-0 text-[11.5px] text-[var(--ink3)]">
            {n.clinchMarkers} {Object.entries(clincherLegend).map(([k, v]) => `${k} = ${v}`).join(", ")}.
          </p>
        </div>
      </aside>

      {/* MAIN */}
      <main id="standings" className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2.5">
            <div className="eyebrow">{n.afterWeek(season, throughWeek)}</div>
            <h1 className="disp pagetitle m-0 text-5xl">{n.playoffPicture}</h1>
          </div>
          <div role="group" aria-label={n.conference} className="seg">
            {(["AFC", "NFC", "ALL"] as const).map((k) => (
              <button key={k} aria-pressed={conf === k} onClick={() => setConf(k)}>
                {k === "ALL" ? n.all : k}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[var(--hl)] px-5 py-4 text-[#0b1530]">
          <div className="flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-[rgba(11,21,48,.12)]">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0b1530" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12h18" />
              <path d="M7 8l-4 4 4 4" />
              <path d="M17 8l4 4-4 4" />
            </svg>
          </div>
          <div className="flex flex-[1_1_320px] flex-col gap-[5px]">
            <div className="disp text-[23px]">
              {n.bubbleTitle(bubbleConf.conference, abbr(lastIn.teamId), abbr(firstOut.teamId), seeds)}
            </div>
            <div className="text-[13.5px] font-medium">
              {recIn === recOut ? n.bothRecord(recIn) : ""}
              {n.holdsLastSpot(teamsById.get(lastIn.teamId)!.fullName, lastIn.decidedBy ?? null)}{" "}
              {n.oddsBefore(
                odd(odds[lastIn.teamId], clinchers[lastIn.teamId]),
                odd(odds[firstOut.teamId], clinchers[firstOut.teamId]),
              )}
            </div>
          </div>
          <a className="btn btn-primary" href="#scenario">
            {n.checkScenario}
          </a>
        </div>

        {shown.map((c) => (
          <section key={c.conference} className="card overflow-hidden" aria-label={n.standingsOf(c.conference)}>
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-[18px] py-4">
              <h2 className="sec">{n.standingsOf(c.conference)}</h2>
              <div className="flex flex-wrap gap-1.5">
                <span className="chip chip-hl">{n.legendBye}</span>
                <span className="chip chip-navy">{n.legendDiv}</span>
                <span className="chip chip-plain">{n.legendWc}</span>
              </div>
            </div>
            <div className="overflow-x-auto border-t border-[var(--line)]">
              <table className="t">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "8%" }}>{n.col.seed}</th>
                    <th scope="col" style={{ width: "35%" }}>{n.col.team}</th>
                    <th scope="col" className="r" style={{ width: "10%" }}>{n.col.record}</th>
                    <th scope="col" className="r" style={{ width: "9%" }}>{n.col.pct}</th>
                    <th scope="col" className="r" style={{ width: "9%" }}>{n.col.div}</th>
                    <th scope="col" className="r" style={{ width: "9%" }}>{n.col.conf}</th>
                    <th scope="col" style={{ width: "20%" }} title={n.asOf(oddsAsOf)}>{n.col.playoffPct}</th>
                  </tr>
                </thead>
                <tbody>{statRows(c).slice(0, seeds)}</tbody>
                <tbody>
                  <tr>
                    <td colSpan={7} className="!p-0">
                      <div
                        role="separator"
                        aria-label={n.playoffLine}
                        className="flex h-[30px] items-center gap-2.5 border-t-2 border-[var(--ink)] bg-[var(--panel2)] px-[18px]"
                      >
                        <span className="disp text-[13px] tracking-[.14em]">{n.playoffLine}</span>
                        <span className="text-[11.5px] text-[var(--ink3)]">{n.inTheHunt(seeds + 1, c.order.length)}</span>
                      </div>
                    </td>
                  </tr>
                  {statRows(c).slice(seeds)}
                </tbody>
              </table>
            </div>
            <p className="m-0 border-t border-[var(--line)] px-[18px] py-3 text-xs text-[var(--ink3)]">{n.oddsFootnote(oddsAsOf)}</p>
          </section>
        ))}

        <section id="slate" className="card flex flex-col gap-4 p-[18px]" aria-label={n.slateLabel(week)}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-col gap-2">
              <div className="eyebrow">{n.pickWinners}</div>
              <h2 className="sec">{n.slateLabel(week)}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[12.5px] font-semibold text-[var(--ink2)]">{n.picked(pickCount, remaining.length)}</span>
              <button className="btn btn-ghost" onClick={() => setPicks({})}>
                {n.clear}
              </button>
            </div>
          </div>
          {weeks.length > 1 && (
            <div role="group" aria-label={n.week} className="seg self-start">
              {weeks.map((w) => (
                <button key={w} aria-pressed={week === w} onClick={() => setWeek(w)}>
                  {n.wk(w)}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2.5">
            {remaining
              .filter((g) => g.week === week)
              .map((g) => {
                const p = g.gameId in picks ? picks[g.gameId] : undefined;
                const away = abbr(g.awayTeamId);
                const home = abbr(g.homeTeamId);
                return (
                  <div key={g.gameId} className="flex flex-col gap-2 rounded-lg border border-[var(--line)] bg-[var(--panel2)] p-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-[.08em] text-[var(--ink3)]">
                      {n.at(away, home)}
                    </span>
                    <div className="flex gap-1.5">
                      <button className="pk" aria-pressed={p === g.awayTeamId} aria-label={n.wins(away)} onClick={() => toggle(g.gameId, g.awayTeamId)}>
                        <span>{away}</span>
                        <span className="rec">{fmt(result.teams[g.awayTeamId].overall)}</span>
                      </button>
                      {rules.standings.tieValue !== null && (
                        <button className="pk tie" aria-pressed={p === null} aria-label={n.tie} onClick={() => toggle(g.gameId, null)}>
                          {n.tieShort}
                        </button>
                      )}
                      <button className="pk" aria-pressed={p === g.homeTeamId} aria-label={n.wins(home)} onClick={() => toggle(g.gameId, g.homeTeamId)}>
                        <span>@{home}</span>
                        <span className="rec">{fmt(result.teams[g.homeTeamId].overall)}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </section>

        <section id="divisions" aria-label={n.divisionRaces} className="flex flex-col gap-3.5">
          <h2 className="sec">{n.divisionRaces}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3">
            {result.divisions
              .filter((d) => conf === "ALL" || d.conference === conf)
              .map((d) => {
                const lead = result.teams[d.order[0].teamId].overall;
                return (
                  <div key={`${d.conference}-${d.division}`} className="card flex flex-col gap-2 p-3.5">
                    <div className="flex items-baseline justify-between">
                      <span className="disp text-[17px]">
                        {d.conference} {d.division}
                      </span>
                      <span className="text-[10.5px] font-semibold tracking-[.08em] text-[var(--ink3)]">{n.col.gb}</span>
                    </div>
                    {d.order.map((t, i) => {
                      const r = result.teams[t.teamId].overall;
                      const gb = (lead.wins - r.wins + (r.losses - lead.losses)) / 2;
                      return (
                        <div
                          key={t.teamId}
                          className="flex items-center gap-2 border-t border-[var(--line)] pt-1.5 text-[13px] tabular-nums"
                          title={t.decidedBy ? n.tiebreakTitle(t.decidedBy) : undefined}
                        >
                          <span className="h-4 w-[3px] rounded-sm" style={{ background: colorOf(abbr(t.teamId)) }} />
                          {teamBtn(t.teamId, `disp w-10 text-base ${i === 0 ? "" : "text-[var(--ink2)]"}`)}
                          <span className="flex-1 text-[var(--ink2)]">{fmt(r)}</span>
                          <span className="w-7 text-right text-[var(--ink3)]">{i === 0 ? "—" : gb}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
          </div>
        </section>
      </main>

      {/* RIGHT RAIL */}
      <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
        <ConditionsPanel
          rules={rules}
          games={games}
          picks={picks}
          goals={goals}
          setGoals={setGoals}
          onApply={setPicks}
          clinchers={clinchers}
        />
        <ScenarioPanel
          rules={rules}
          games={games}
          picks={picks}
          teamId={teamId}
          onTeamChange={setTeamId}
          onApply={setPicks}
          onPick={(gameId, winner) => setPicks((p) => ({ ...p, [gameId]: winner }))}
        />
      </aside>
    </div>
  );
}
