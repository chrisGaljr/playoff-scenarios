import type { Metadata } from "next";
import { Suspense } from "react";
import SeasonPicker from "@/components/season-picker";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { potentialReturn, signed, splitBets } from "@/lib/bets";
import { dateTime, money } from "@/lib/format";
import { getSeasons } from "@/lib/get-seasons";
import { teamsById } from "@/lib/nfl/teams";
import { pickSeason } from "@/lib/seasons";
import type { Bet, BetStatus } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import ProfileShell from "../profile-shell";

type BetRow = Omit<Bet, "season_id" | "user_id" | "placed_at">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).betslip.title };
}

export default async function Page(props: PageProps<"/[lang]/profile/betslip">) {
  const t = (await getDictionary()).betslip;
  return (
    <ProfileShell page="betslip" title={t.title} intro={t.intro}>
      <Suspense fallback={<div className="card h-96" />}>
        <Betslip searchParams={props.searchParams} />
      </Suspense>
    </ProfileShell>
  );
}

async function Betslip({ searchParams }: { searchParams: PageProps<"/[lang]/profile/betslip">["searchParams"] }) {
  const [user, { season: requested }, seasons, t, locale] = await Promise.all([
    requireUser("/profile/betslip"),
    searchParams,
    getSeasons(),
    getDictionary(),
    getLocale(),
  ]);
  const season = pickSeason(seasons, requested);
  if (!season) return <p className="card p-6 text-[14px] text-[var(--ink2)]">{t.betslip.noSeasons}</p>;

  const supabase = await createClient();
  const [bets, standing] = await Promise.all([
    // Other players' bets are readable once a game starts, so filter to our own.
    supabase
      .from("bets")
      .select("id, game_id, team_id, market, line, odds, stake, status, payout, game_starts_at, settled_at")
      .eq("season_id", season.id)
      .eq("user_id", user.id)
      .order("placed_at", { ascending: false })
      .limit(200),
    supabase
      .from("season_standings")
      .select("cash, at_risk, bets_won, bets_lost")
      .eq("season_id", season.id)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const picker = <SeasonPicker seasons={seasons} current={season.id} basePath="/profile/betslip" label={t.leaderboard.season} />;
  if (bets.error || standing.error) {
    console.error("Loading a player's bets failed", bets.error ?? standing.error);
    return (
      <>
        {picker}
        <p role="alert" className="card p-6 text-[14px] text-[var(--down-ink)]">{t.betslip.loadFailed}</p>
      </>
    );
  }

  const { open, settled } = splitBets<BetRow>(bets.data);
  const totals = standing.data;
  return (
    <>
      {picker}
      {totals && (
        <dl className="card grid grid-cols-3 gap-4 p-5">
          <Stat label={t.standings.cash} value={money(totals.cash, locale)} />
          <Stat label={t.standings.atRisk} value={money(totals.at_risk, locale)} />
          <Stat label={t.standings.betsWL} value={`${totals.bets_won}-${totals.bets_lost}`} />
        </dl>
      )}
      <BetList id="open" title={t.betslip.open} empty={t.betslip.noOpen} bets={open} t={t} locale={locale} />
      <BetList id="settled" title={t.betslip.settled} empty={t.betslip.noSettled} bets={settled} t={t} locale={locale} />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-[12px] font-semibold uppercase tracking-[.08em] text-[var(--ink2)]">{label}</dt>
      <dd className="disp text-[26px]">{value}</dd>
    </div>
  );
}

const statusChip: Record<BetStatus, string> = {
  open: "chip-navy",
  won: "chip-up",
  lost: "bg-[var(--down-tint)] text-[var(--down-ink)]",
  push: "chip-plain",
  void: "chip-plain",
};

function BetList({ id, title, empty, bets, t, locale }: {
  id: "open" | "settled";
  title: string;
  empty: string;
  bets: BetRow[];
  t: Dictionary;
  locale: Locale;
}) {
  const b = t.betslip;
  return (
    <section className="card overflow-hidden" aria-labelledby={id}>
      <div className="border-b border-[var(--line)] p-4">
        <h2 id={id} className="sec">{title}</h2>
      </div>
      {bets.length === 0 ? (
        <p className="p-6 text-[14px] text-[var(--ink2)]">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="t">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th scope="col">{b.pick}</th>
                <th scope="col">{b.game}</th>
                <th scope="col" className="r">{b.odds}</th>
                <th scope="col" className="r">{b.stake}</th>
                <th scope="col" className="r">{id === "open" ? b.toReturn : b.returned}</th>
                <th scope="col" className="r">{b.status}</th>
              </tr>
            </thead>
            <tbody>
              {bets.map((bet) => (
                <tr key={bet.id}>
                  <th scope="row">
                    {/* Only NFL team names are in the app so far; other sports show the id. */}
                    <span className="text-[13.5px] font-semibold">{teamsById.get(bet.team_id)?.fullName ?? bet.team_id}</span>
                    <span className="block text-[12px] text-[var(--ink3)]">
                      {b.markets[bet.market]}{bet.line !== null && ` ${signed(bet.line)}`}
                    </span>
                  </th>
                  <td>{dateTime(bet.game_starts_at, locale)}</td>
                  <td className="r">{signed(bet.odds)}</td>
                  <td className="r">{money(bet.stake, locale)}</td>
                  <td className="r font-semibold">{money(bet.payout ?? potentialReturn(bet.odds, bet.stake), locale)}</td>
                  <td className="r"><span className={`chip ${statusChip[bet.status]}`}>{b.statuses[bet.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
