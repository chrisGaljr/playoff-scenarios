import { CARD, Cell, Champion, Column, EmptyRow, FinalBanner, Footer, Pair, Score, TeamRow } from "@/components/bracket";
import { intlLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { NbaBracket, NbaConference, NbaSeries, Round, SeriesSide } from "@/lib/nba/bracket";
import { nbaColorOf } from "@/lib/nba/team-colors";

type Ctx = { t: Pick<Dictionary, "bracket" | "nbaBracket">; locale: Locale };

/** Round order across the page: the West's rounds run in, the East mirrors them. */
const HEADER: Round[] = ["R1", "R2", "CF", "F", "CF", "R2", "R1"];

/**
 * The bracket, laid out like the NFL one: West in from the left, East from the
 * right, the Finals in the middle. Narrow screens scroll it sideways.
 */
export default function NbaBracketView({ bracket, ...ctx }: { bracket: NbaBracket } & Ctx) {
  const { bracket: common, nbaBracket: t } = ctx.t;
  const { champion } = bracket;

  return (
    <section className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6" aria-label={t.metaTitle}>
      <div className="min-w-[1240px]">
        <div className="mb-2 flex justify-between px-1">
          <span className="disp text-[26px] italic text-[var(--down-ink)]">{t.west}</span>
          <span className="disp text-[26px] italic text-[var(--accent-ink)]">{t.east}</span>
        </div>
        <div className="card brk mb-5 py-3">
          {HEADER.map((round, i) => (
            <span key={i} className="disp self-center text-center text-[15px] italic">{t.rounds[round]}</span>
          ))}
        </div>

        <div className="brk min-h-[600px]">
          <FirstRound side="l" conference={bracket.west} {...ctx} />
          <SecondRound side="l" conference={bracket.west} {...ctx} />
          <ConferenceFinal side="l" conference={bracket.west} {...ctx} />

          <div className="brk-col">
            <div className="brk-cell brk-final">
              <div className="relative w-full">
                <SeriesCard
                  series={bracket.finals}
                  {...ctx}
                  // Seasons are named by their starting year; the Finals are played in the next one.
                  header={<FinalBanner label={t.rounds.F} value={String(bracket.season + 1)} />}
                />
                {champion && (
                  <Champion
                    label={common.champion}
                    name={champion.fullName}
                    logo={champion.logo}
                    note={champion.record && common.record(champion.record)}
                  />
                )}
              </div>
            </div>
          </div>

          <ConferenceFinal side="r" conference={bracket.east} {...ctx} />
          <SecondRound side="r" conference={bracket.east} {...ctx} />
          <FirstRound side="r" conference={bracket.east} {...ctx} />
        </div>
      </div>
    </section>
  );
}

type RoundProps = { side: "l" | "r"; conference: NbaConference } & Ctx;

function FirstRound({ side, conference, ...ctx }: RoundProps) {
  const cells = conference.R1.map((s, i) => <Cell key={i}><SeriesCard series={s} {...ctx} /></Cell>);
  return (
    <Column side={side} kind="first">
      <Pair>{cells.slice(0, 2)}</Pair>
      <Pair>{cells.slice(2)}</Pair>
    </Column>
  );
}

function SecondRound({ side, conference, ...ctx }: RoundProps) {
  return (
    <Column side={side} kind="middle">
      <Pair>{conference.R2.map((s, i) => <Cell key={i}><SeriesCard series={s} {...ctx} /></Cell>)}</Pair>
    </Column>
  );
}

function ConferenceFinal({ side, conference, ...ctx }: RoundProps) {
  return (
    <Column side={side} kind="last">
      <Pair><Cell><SeriesCard series={conference.CF} {...ctx} /></Cell></Pair>
    </Column>
  );
}

/** A series: two team rows with their wins, then "Final | 6 games" or "Game 3 | Apr 24". */
function SeriesCard({ series, header, t, locale }: { series: NbaSeries | null; header?: React.ReactNode } & Ctx) {
  const { bracket: common, nbaBracket: nba } = t;
  const known = series?.top.team || series?.bottom.team;
  if (!series || !known) {
    return (
      <div className={CARD}>
        {header}
        <EmptyRow label={common.tbd} />
        <EmptyRow label={common.tbd} />
        <Footer left={null} right={null} />
      </div>
    );
  }

  const row = ({ team, wins }: SeriesSide) => {
    if (!team) return <EmptyRow label={common.tbd} />;
    const result = series.winnerId === null ? null : series.winnerId === team.id ? "won" : "lost";
    return (
      <TeamRow
        abbr={team.abbr}
        title={team.record ? `${team.fullName} · ${common.record(team.record)}` : team.fullName}
        color={nbaColorOf(team.abbr)}
        logo={team.logo}
        seed={team.seed}
        seedLabel={common.seed}
        right={series.played > 0 && <Score value={wins} result={result} winnerLabel={common.winner} />}
      />
    );
  };
  const name = (side: SeriesSide) => side.team?.fullName ?? common.tbd;
  const label = "font-bold uppercase tracking-[.08em] text-[var(--ink2)]";

  return (
    <div className={CARD} role="group" aria-label={nba.matchup(name(series.top), name(series.bottom))}>
      {header}
      <div className="py-1">
        {row(series.top)}
        {row(series.bottom)}
      </div>
      {series.winnerId !== null ? (
        <Footer left={<span className={label}>{common.final}</span>} right={nba.games(series.played)} />
      ) : (
        <Footer
          left={<span className={label}>{nba.game(series.played + 1)}</span>}
          right={series.nextGame && gameDay(series.nextGame, locale)}
          highlight
        />
      )}
    </div>
  );
}

/** Day of the next game in the reader's likely time zone. */
function gameDay(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    month: "short",
    day: "numeric",
    timeZone: locale === "hu" ? "Europe/Budapest" : "America/New_York",
  }).format(new Date(iso));
}
