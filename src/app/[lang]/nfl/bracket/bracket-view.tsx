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
type Side = "l" | "r";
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
                    header={
                      <div className="flex h-[72px] flex-col items-center justify-center bg-gradient-to-br from-[var(--primary-dark)] to-[var(--primary)] text-white">
                        <span className="text-[10.5px] font-semibold uppercase tracking-[.2em] opacity-80">{t.rounds.SB}</span>
                        <span className="disp text-[30px] italic">{superBowlNumeral(bracket.season)}</span>
                      </div>
                    }
                  />
                  {bracket.champion && <Champion team={bracket.champion} t={t} />}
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

// --- Bracket structure ----------------------------------------------------------

/** A round's column. Every column feeds the next one; all but the first are fed. */
function Column({ side, kind, children }: { side: Side; kind: "first" | "middle" | "last"; children: React.ReactNode }) {
  const cls = ["brk-col", `brk-${side}`, "brk-out", kind !== "first" && "brk-in"].filter(Boolean).join(" ");
  return <div className={cls}>{children}</div>;
}

/** Two slots that feed the same next-round game, joined by a line (one slot: no join). */
function Pair({ children }: { children: React.ReactNode[] | React.ReactNode }) {
  const join = Array.isArray(children) && children.length === 2;
  return <div className={`brk-pair ${join ? "brk-join" : ""}`}>{children}</div>;
}

function Cell({ children }: { children: React.ReactNode }) {
  return <div className="brk-cell"><div className="w-full">{children}</div></div>;
}

// --- Cards ------------------------------------------------------------------------

const CARD = "overflow-hidden rounded-md bg-[var(--panel)] shadow-[var(--shadow)]";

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
    const won = game.winnerId === team.id;
    const lost = game.winnerId !== null && !won;
    return (
      <span className={`disp flex items-center gap-1 text-[22px] italic tabular-nums ${lost ? "text-[var(--ink3)]" : ""}`}>
        {won && <span aria-hidden="true" className="text-[11px] not-italic">▶</span>}
        {won && <span className="sr-only">{t.winner}:</span>}
        {points}
      </span>
    );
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
    <div className="flex h-10 items-center gap-2 pr-3" title={team.record ? `${team.fullName} · ${t.record(team.record)}` : team.fullName}>
      <span className="h-7 w-[3px] flex-none rounded-r-sm" style={{ background: team.color ?? colorOf(team.abbr) }} />
      <span className="w-4 flex-none text-center text-[12px] font-medium tabular-nums text-[var(--ink3)]">
        {team.seed !== null && (
          <>
            <span aria-hidden="true">{team.seed}</span>
            <span className="sr-only">{t.seed(team.seed)}</span>
          </>
        )}
      </span>
      {team.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- small remote SVG; the image optimizer doesn't take SVGs
        <img src={team.logo} alt="" width={26} height={26} loading="lazy" className="size-[26px] flex-none object-contain" />
      ) : (
        <span className="size-[26px] flex-none" />
      )}
      <span className="disp min-w-0 flex-1 text-[22px] italic">{team.abbr}</span>
      {right}
    </div>
  );
}

function EmptyRow({ label }: { label: string }) {
  return (
    <div className="flex h-10 items-center px-4 text-[12px] font-semibold uppercase tracking-[.1em] text-[var(--ink3)] first-of-type:mt-1 last-of-type:mb-1">
      {label}
    </div>
  );
}

/** Card footer in two halves, like "FINAL | Jan 13". */
function Footer({ left, right, highlight = false }: { left: React.ReactNode; right: React.ReactNode; highlight?: boolean }) {
  return (
    <div className="grid h-8 grid-cols-2 items-center border-t border-[var(--line)] text-[11.5px]">
      <span className="flex justify-center">{left}</span>
      <span
        className={`truncate border-l border-[var(--line)] text-center tabular-nums ${highlight ? "font-bold text-[var(--accent-ink)]" : "font-medium text-[var(--ink2)]"}`}
      >
        {right}
      </span>
    </div>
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

function Champion({ team, t }: { team: BracketTeam; t: T }) {
  return (
    <div className="absolute inset-x-0 top-full mt-6 flex flex-col items-center gap-1.5 text-center">
      <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.14em] text-[var(--hl-ink)]">
        <TrophyIcon />
        {t.champion}
      </span>
      {team.logo && (
        // eslint-disable-next-line @next/next/no-img-element -- see TeamRow
        <img src={team.logo} alt="" width={44} height={44} className="size-11 object-contain" />
      )}
      <span className="disp text-[22px] italic leading-tight">{team.fullName}</span>
      {team.record && <span className="text-[12px] text-[var(--ink3)]">{t.record(team.record)}</span>}
    </div>
  );
}

const TrophyIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />
  </svg>
);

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
