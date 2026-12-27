"use client";

import { useRef, useState } from "react";
import { colorOf } from "@/app/[lang]/nfl/team-colors";
import { CARD, Champion, FinalBanner, TeamRow, TrophyIcon } from "@/components/bracket";
import { useDictionary } from "@/i18n/client";
import type { Dictionary } from "@/i18n/dictionaries";
import { superBowlNumeral } from "@/lib/nfl/bracket";
import {
  markOf, matchups, numberRange, slotsIn, ROUND_COUNT,
  type Field, type Matchup, type Pick, type Picks, type PickSport, type Results, type Side, type Slot,
} from "@/lib/picks/picks";

/** Given while picks can be changed; without it the board is read-only. */
export interface PickHandlers {
  onWinner: (slotId: string, teamId: string) => void;
  onNumber: (slotId: string, number: number | null) => void;
}

const roundNames = (sport: PickSport, t: Dictionary): string[] => {
  const nfl = t.bracket.rounds;
  const nba = t.nbaBracket.rounds;
  return sport === "nfl" ? [nfl.WC, nfl.DIV, nfl.CONF, nfl.SB] : [nba.R1, nba.R2, nba.CF, nba.F];
};

type BoardProps = {
  field: Field;
  picks: Picks;
  handlers?: PickHandlers;
  /** Marks picks as right or wrong. */
  results?: Results;
  championLabel: string;
};

/** A filled-out (or being filled out) bracket: drawn in full on wide screens, one round at a time on narrow ones. */
export default function PicksBoard(props: BoardProps) {
  const known = matchups(props.field, props.picks);
  const card = (slot: Slot, header?: React.ReactNode) => (
    <SlotCard
      key={slot.id}
      slot={slot}
      matchup={known[slot.id]}
      pick={props.picks[slot.id]}
      field={props.field}
      handlers={props.handlers}
      results={props.results}
      header={header}
    />
  );
  return (
    <>
      <div className="hidden lg:block"><FullBracket {...props} card={card} /></div>
      <div className="lg:hidden"><RoundList {...props} card={card} /></div>
    </>
  );
}

type LayoutProps = BoardProps & { card: (slot: Slot, header?: React.ReactNode) => React.ReactNode };

function useFinal(field: Field, picks: Picks) {
  const t = useDictionary();
  const [slot] = slotsIn(field.sport, ROUND_COUNT - 1, "final");
  const champion = picks[slot.id] ? field.teams[picks[slot.id].winner] : null;
  const banner =
    field.sport === "nfl" ? (
      <FinalBanner label={t.bracket.rounds.SB} value={superBowlNumeral(field.season)} />
    ) : (
      // Seasons are named by their starting year; the Finals are played in the next one.
      <FinalBanner label={t.nbaBracket.rounds.F} value={String(field.season + 1)} />
    );
  return { slot, champion, banner };
}

// --- Wide screens -------------------------------------------------------------------

function FullBracket({ field, picks, championLabel, card }: LayoutProps) {
  const t = useDictionary();
  const names = roundNames(field.sport, t);
  const { slot: final, champion, banner } = useFinal(field, picks);
  const sides = t.picks.sides[field.sport];
  const nfl = field.sport === "nfl";

  const column = (round: number, side: "l" | "r") => {
    const cells = slotsIn(field.sport, round, side).map((s) => <div key={s.id} className="brk-cell"><div className="w-full">{card(s)}</div></div>);
    if (nfl && round === 0) cells.unshift(<div key="bye" className="brk-cell"><div className="w-full"><ByeCard field={field} side={side} /></div></div>);
    // The NFL reseeds after the wild card round, so no lines are drawn from there: they could be wrong.
    const cls = ["brk-col", `brk-${side}`, !(nfl && round === 0) && "brk-out", round > (nfl ? 1 : 0) && "brk-in"].filter(Boolean).join(" ");
    const pairs = cells.length > 2 ? [cells.slice(0, 2), cells.slice(2)] : [cells];
    return (
      <div key={`${side}${round}`} className={cls}>
        {pairs.map((pair, i) => <div key={i} className={`brk-pair ${pair.length === 2 ? "brk-join" : ""}`}>{pair}</div>)}
      </div>
    );
  };

  return (
    <section className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6" aria-label={t.picks.metaTitle[field.sport]}>
      <div className="min-w-[1240px]">
        <div className="mb-2 flex justify-between px-1">
          <span className="disp text-[26px] italic text-[var(--down-ink)]">{sides.l}</span>
          <span className="disp text-[26px] italic text-[var(--accent-ink)]">{sides.r}</span>
        </div>
        <div className="card brk mb-5 py-3">
          {[0, 1, 2, 3, 2, 1, 0].map((round, i) => (
            <span key={i} className="disp self-center text-center text-[15px] italic">{names[round]}</span>
          ))}
        </div>
        <div className="brk min-h-[620px]">
          {[0, 1, 2].map((round) => column(round, "l"))}
          <div className="brk-col">
            <div className="brk-cell brk-final">
              <div className="relative w-full">
                {card(final, banner)}
                {champion && <Champion label={championLabel} name={champion.name} logo={champion.logo} note={null} />}
              </div>
            </div>
          </div>
          {[2, 1, 0].map((round) => column(round, "r"))}
        </div>
      </div>
    </section>
  );
}

// --- Narrow screens -----------------------------------------------------------------

function RoundList({ field, picks, championLabel, card }: LayoutProps) {
  const t = useDictionary();
  const names = roundNames(field.sport, t);
  const { slot: final, champion, banner } = useFinal(field, picks);
  const [round, setRound] = useState(0);
  const top = useRef<HTMLElement>(null);

  const go = (to: number) => {
    setRound(to);
    top.current?.scrollIntoView({ block: "start" });
  };

  return (
    <section ref={top} className="flex scroll-mt-4 flex-col gap-5" aria-label={t.picks.metaTitle[field.sport]}>
      <nav aria-label={t.picks.roundsLabel} className="seg !grid grid-cols-2 sm:grid-cols-4">
        {names.map((name, i) => (
          <button key={i} type="button" aria-pressed={i === round} onClick={() => setRound(i)} className="!px-2 !text-[13px]">{name}</button>
        ))}
      </nav>

      {round === ROUND_COUNT - 1 ? (
        <div className={`relative ${champion ? "mb-36" : ""}`}>
          {card(final, banner)}
          {champion && <Champion label={championLabel} name={champion.name} logo={champion.logo} note={null} />}
        </div>
      ) : (
        (["l", "r"] as const).map((side) => (
          <div key={side} className="flex flex-col gap-3">
            <h2 className="sec">{t.picks.sides[field.sport][side]}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {field.byes && round === 0 && <ByeCard field={field} side={side} />}
              {slotsIn(field.sport, round, side).map((s) => card(s))}
            </div>
          </div>
        ))
      )}

      <div className="flex justify-between gap-3">
        <button type="button" className="btn btn-ghost !min-h-11" disabled={round === 0} onClick={() => go(round - 1)}>{t.picks.previousRound}</button>
        <button type="button" className="btn btn-ghost !min-h-11" disabled={round === ROUND_COUNT - 1} onClick={() => go(round + 1)}>{t.picks.nextRound}</button>
      </div>
    </section>
  );
}

// --- Cards --------------------------------------------------------------------------

function Team({ field, id, right }: { field: Field; id: string; right?: React.ReactNode }) {
  const t = useDictionary().bracket;
  const team = field.teams[id];
  return (
    <TeamRow
      abbr={team.abbr}
      title={team.record ? `${team.name} · ${t.record(team.record)}` : team.name}
      color={team.color ?? colorOf(team.abbr)}
      logo={team.logo}
      seed={team.seed}
      seedLabel={t.seed}
      right={right}
    />
  );
}

function ByeCard({ field, side }: { field: Field; side: Exclude<Side, "final"> }) {
  const t = useDictionary().bracket;
  if (!field.byes) return null;
  return (
    <div className={CARD}>
      <Team field={field} id={field.byes[side]} />
      <div className="flex h-7 items-center justify-center gap-1.5 border-t border-[var(--line)] text-[11px] font-semibold uppercase tracking-[.08em] text-[var(--ink2)]">
        <TrophyIcon />
        {t.bye}
      </div>
    </div>
  );
}

function SlotCard({ slot, matchup, pick, field, handlers, results, header }: {
  slot: Slot;
  matchup: Matchup;
  pick: Pick | undefined;
  field: Field;
  handlers?: PickHandlers;
  results?: Results;
  header?: React.ReactNode;
}) {
  const t = useDictionary();
  const p = t.picks;
  const ready = matchup[0] !== null && matchup[1] !== null;
  const mark = pick && results ? markOf(results, slot.round, pick.winner) : null;
  const name = (id: string | null) => (id ? field.teams[id].name : t.bracket.tbd);
  const label = field.sport === "nfl" && slot.side !== "final" ? t.bracket.matchup : t.nbaBracket.matchup;

  const row = (id: string | null, i: number) => {
    if (id === null) {
      return (
        <div key={i} className="flex h-10 items-center px-4 text-[12px] font-semibold uppercase tracking-[.1em] text-[var(--ink3)]">
          {t.bracket.tbd}
        </div>
      );
    }
    const picked = pick?.winner === id;
    const right = picked && (
      mark ? (
        <span
          title={p[mark]}
          className={`flex size-6 flex-none items-center justify-center rounded-full text-[13px] font-bold ${mark === "right" ? "bg-[var(--up-tint)] text-[var(--up-ink)]" : "bg-[var(--down-tint)] text-[var(--down-ink)]"}`}
        >
          <span aria-hidden="true">{mark === "right" ? "✓" : "✕"}</span>
          <span className="sr-only">{p[mark]}</span>
        </span>
      ) : (
        <span aria-hidden="true" className="text-[16px] font-bold text-[var(--accent-ink)]">✓</span>
      )
    );
    const look = `${picked ? "bg-[var(--navy-tint)]" : ""} ${pick && !picked ? "opacity-55" : ""}`;
    if (!handlers || !ready) {
      return (
        <div key={id} className={look}>
          <Team field={field} id={id} right={right} />
          {picked && <span className="sr-only">{t.bracket.winner}</span>}
        </div>
      );
    }
    return (
      <button
        key={id}
        type="button"
        aria-pressed={picked}
        aria-label={p.pickTeam(field.teams[id].name)}
        onClick={() => handlers.onWinner(slot.id, id)}
        className={`block w-full cursor-pointer text-left transition-colors hover:bg-[var(--panel2)] hover:opacity-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-ink)] ${look}`}
      >
        <Team field={field} id={id} right={right} />
      </button>
    );
  };

  return (
    <div className={CARD} role="group" aria-label={ready ? label(name(matchup[0]), name(matchup[1])) : t.bracket.tbd}>
      {header}
      <div className="py-1">{matchup.map(row)}</div>
      <div className="flex h-10 items-center justify-center gap-2 border-t border-[var(--line)] px-2 text-[11.5px] font-medium text-[var(--ink2)]">
        {ready && <NumberField slotId={slot.id} pick={pick} field={field} onNumber={handlers?.onNumber} />}
      </div>
    </div>
  );
}

/** Winning margin (NFL) or series length (NBA). It belongs to the winner, so it comes after picking one. */
function NumberField({ slotId, pick, field, onNumber }: {
  slotId: string;
  pick: Pick | undefined;
  field: Field;
  onNumber?: PickHandlers["onNumber"];
}) {
  const t = useDictionary().picks;
  const { min, max } = numberRange[field.sport];
  const team = pick ? field.teams[pick.winner].name : "";
  const missing = pick && pick.number === null;

  if (!onNumber) {
    if (!pick) return null;
    const value = pick.number ?? "–";
    return field.sport === "nfl" ? <span>{t.margin} <b className="tabular-nums">{value}</b> {t.marginUnit}</span> : <span>{t.games}: <b className="tabular-nums">{value}</b></span>;
  }

  if (field.sport === "nfl") {
    return (
      <>
        <span aria-hidden="true">{t.margin}</span>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          disabled={!pick}
          aria-label={t.marginLabel(team)}
          value={pick?.number ?? ""}
          onChange={(e) => {
            const n = Number(e.target.value.replace(/\D/g, ""));
            onNumber(slotId, n >= min && n <= max ? n : null);
          }}
          className={`h-7 w-11 rounded-md border bg-[var(--panel)] text-center text-[16px] font-bold tabular-nums text-[var(--ink)] outline-none focus:border-[var(--accent-ink)] disabled:opacity-40 lg:text-[13px] ${missing ? "border-[var(--hl)]" : "border-[var(--line)]"}`}
        />
        <span aria-hidden="true">{t.marginUnit}</span>
      </>
    );
  }

  return (
    <div role="group" aria-label={t.gamesLabel(team)} className="flex items-center gap-1">
      <span aria-hidden="true" className="mr-0.5">{t.games}</span>
      {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => (
        <button
          key={n}
          type="button"
          disabled={!pick}
          aria-pressed={pick?.number === n}
          aria-label={t.gamesOption(n)}
          onClick={() => onNumber(slotId, n)}
          className={`h-7 w-6 cursor-pointer rounded-md border text-[12.5px] font-bold tabular-nums disabled:cursor-default disabled:opacity-40 max-lg:h-8 max-lg:w-9 ${
            pick?.number === n
              ? "border-[var(--primary)] bg-[var(--primary)] text-white"
              : `${missing ? "border-[var(--hl)]" : "border-[var(--line)]"} hover:border-[var(--accent-ink)]`
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  );
}
