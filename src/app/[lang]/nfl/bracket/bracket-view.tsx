import { CARD, Cell, Champion, Column, EmptyRow, FinalBanner, Footer, Pair, Score, TeamRow as TeamRowBase, TrophyIcon } from "@/components/bracket";
import type { Dictionary } from "@/i18n/dictionaries";
import { intlLocale, type Locale } from "@/i18n/config";
import {
  layoutConference,
  roundDates,
  superBowlNumeral,
  type Bracket,
  type BracketGame,
  type BracketTeam,
  type Round,
  type WildCardSlot,
} from "@/lib/nfl/bracket";
import { colorOf } from "../team-colors";

type T = Dictionary["bracket"];
type Ctx = { t: T; locale: Locale };

/** Round order across the page: AFC rounds run in, the NFC mirrors them. */
const HEADER: Round[] = ["WC", "DIV", "CONF", "SB", "CONF", "DIV", "WC"];

/**
 * The bracket, laid out like NFL.com's: a header bar with each round's
 * dates, then game cards on the page background joined by thin lines (.brk-*
 * in globals.css). AFC in from the left, NFC from the right, the Super Bowl in
 * the middle. Narrow screens scroll it sideways.
 */
export default function BracketView({ bracket, t, locale }: { bracket: Bracket; t: T; locale: Locale }) {
  const afc = layoutConference(bracket.AFC);
  const nfc = layoutConference(bracket.NFC);
  const dates = roundDates(bracket);
  const ctx = { t, locale };

  return (
    <section className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6" aria-label={t.title}>
      <div className="min-w-[1080px]">
        <div className="card brk mb-5 py-3">
          {HEADER.map((round, i) => (
            <div key={i} className={`relative flex flex-col items-center gap-0.5 text-center ${i === 0 ? "pl-12" : i === HEADER.length - 1 ? "pr-12" : ""}`}>
              {i === 0 && <span className="disp absolute left-4 top-1/2 -translate-y-1/2 text-[26px] italic text-[var(--down-ink)]">AFC</span>}
              {i === HEADER.length - 1 && (
                <span className="disp absolute right-4 top-1/2 -translate-y-1/2 text-[26px] italic text-[var(--accent-ink)]">NFC</span>
              )}
              <span className="disp text-[15px] italic">{t.rounds[round]}</span>
              <span className="text-[11px] font-medium uppercase tracking-[.06em] text-[var(--ink3)]">
                {dateRange(dates[round], locale)}
              </span>
            </div>
          ))}
        </div>

        <div className="brk min-h-[540px]">
            <Column side="l" kind="first">
              <Pair>{afc.wc.slice(0, 2).map((s, i) => <WildCard key={i} slot={s} {...ctx} />)}</Pair>
              <Pair>{afc.wc.slice(2).map((s, i) => <WildCard key={i} slot={s} {...ctx} />)}</Pair>
            </Column>
            <Column side="l" kind="middle">
              <Pair>{afc.div.map((g, i) => <Cell key={i}><GameCard game={g} {...ctx} /></Cell>)}</Pair>
            </Column>
            <Column side="l" kind="last">
              <Pair><Cell><GameCard game={afc.conf} {...ctx} /></Cell></Pair>
            </Column>

            <div className="brk-col">
              <div className="brk-cell brk-final">
                <div className="relative w-full">
                  <GameCard
                    game={bracket.superBowl}
                    {...ctx}
                    header={<FinalBanner label={t.rounds.SB} value={superBowlNumeral(bracket.season)} />}
                  />
                  {bracket.champion && (
                    <Champion
                      label={t.champion}
                      name={bracket.champion.fullName}
                      logo={bracket.champion.logo}
                      note={bracket.champion.record && t.record(bracket.champion.record)}
                    />
                  )}
                </div>
              </div>
            </div>

            <Column side="r" kind="last">
              <Pair><Cell><GameCard game={nfc.conf} {...ctx} /></Cell></Pair>
            </Column>
            <Column side="r" kind="middle">
              <Pair>{nfc.div.map((g, i) => <Cell key={i}><GameCard game={g} {...ctx} /></Cell>)}</Pair>
            </Column>
            <Column side="r" kind="first">
              <Pair>{nfc.wc.slice(0, 2).map((s, i) => <WildCard key={i} slot={s} {...ctx} />)}</Pair>
              <Pair>{nfc.wc.slice(2).map((s, i) => <WildCard key={i} slot={s} {...ctx} />)}</Pair>
            </Column>
        </div>
      </div>
    </section>
  );
}

// --- Cards ------------------------------------------------------------------------

function WildCard({ slot, t, locale }: { slot: WildCardSlot } & Ctx) {
  if (slot?.kind !== "bye") return <Cell><GameCard game={slot?.game ?? null} t={t} locale={locale} /></Cell>;
  const team = slot.team;
  return (
    <Cell>
      <div className={CARD}>
        <TeamRow team={team} t={t} right={team.record && <span className="text-[13px] font-semibold tabular-nums text-[var(--ink3)]">{team.record}</span>} />
        <div className="flex h-7 items-center justify-center gap-1.5 border-t border-[var(--line)] text-[11px] font-semibold uppercase tracking-[.08em] text-[var(--ink2)]">
          <TrophyIcon />
          {t.bye}
        </div>
      </div>
    </Cell>
  );
}

/** A game: two team rows, then a footer with the result or kickoff and the date. */
function GameCard({ game, t, locale, header }: { game: BracketGame | null; header?: React.ReactNode } & Ctx) {
  if (!game) {
    return (
      <div className={CARD}>
        {header}
        <EmptyRow label={t.tbd} />
        <EmptyRow label={t.tbd} />
        <Footer left={null} right={null} />
      </div>
    );
  }
  const score = (team: BracketTeam, points: number | null) => {
    if (game.status === "scheduled" || points === null) return null;
    const result = game.winnerId === null ? null : game.winnerId === team.id ? "won" : "lost";
    return <Score value={points} result={result} winnerLabel={t.winner} />;
  };
  return (
    <div className={CARD} role="group" aria-label={t.matchup(game.away.fullName, game.home.fullName)}>
      {header}
      <div className="py-1">
        <TeamRow team={game.away} t={t} right={score(game.away, game.awayScore)} />
        <TeamRow team={game.home} t={t} right={score(game.home, game.homeScore)} />
      </div>
      <Footer left={<Status game={game} t={t} />} right={when(game, locale)} highlight={game.status !== "final"} />
    </div>
  );
}

function TeamRow({ team, t, right }: { team: BracketTeam; t: T; right?: React.ReactNode }) {
  return (
    <TeamRowBase
      abbr={team.abbr}
      title={team.record ? `${team.fullName} · ${t.record(team.record)}` : team.fullName}
      color={team.color ?? colorOf(team.abbr)}
      logo={team.logo}
      seed={team.seed}
      seedLabel={t.seed}
      right={right}
    />
  );
}

function Status({ game, t }: { game: BracketGame } & Pick<Ctx, "t">) {
  const cls = "font-bold uppercase tracking-[.08em]";
  if (game.status === "final") {
    return <span className={`${cls} ${game.overtime ? "text-[var(--hl-ink)]" : "text-[var(--ink2)]"}`}>{game.overtime ? t.finalOT : t.final}</span>;
  }
  if (game.status === "live") return <span className={`${cls} text-[var(--up-ink)]`}>● {t.live}</span>;
  return null;
}

// --- Dates --------------------------------------------------------------------------

/** "Jan 13 – Jan 16", or one day; empty while a round has no games yet. */
function dateRange(range: { from: string; to: string } | null, locale: Locale): string {
  if (!range) return "";
  const day = (d: string) => formatDay(d, locale);
  return range.from === range.to ? day(range.from) : `${day(range.from)} – ${day(range.to)}`;
}

function formatDay(date: string, locale: Locale): string {
  // A plain date: format it in UTC so it isn't shifted a day.
  return new Intl.DateTimeFormat(intlLocale[locale], { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

/** Game day for finished games; kickoff time in the reader's likely time zone otherwise. */
function when(game: BracketGame, locale: Locale): string {
  if (game.status === "final" || !game.kickoff) return game.date ? formatDay(game.date, locale) : "";
  return new Intl.DateTimeFormat(intlLocale[locale], {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: locale === "hu" ? "Europe/Budapest" : "America/New_York",
    timeZoneName: "short",
  }).format(new Date(game.kickoff));
}
