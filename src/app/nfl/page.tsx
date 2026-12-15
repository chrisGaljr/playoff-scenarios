import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { loadLeagueRules } from "@/lib/rules/load";
import { nflFixture, nflOdds } from "@/lib/nfl/fixture";
import Calculator from "./calculator";

export const metadata: Metadata = {
  title: "NFL Scenarios",
  description: "NFL standings calculator and playoff scenario finder",
};

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-[var(--line)] bg-[var(--panel)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
          <h1 className="disp text-[22px]">NFL playoff scenarios</h1>
          <span className="text-xs font-semibold uppercase tracking-[.1em] text-[var(--ink3)]">
            Final through Wk {nflFixture.throughWeek} · {nflFixture.season} season · saved {nflFixture.fetchedAt.slice(0, 10)}
          </span>
        </div>
      </div>

      <Suspense fallback={<p className="mx-auto w-full max-w-[1440px] p-6">Loading rules…</p>}>
        <WithRules />
      </Suspense>
    </div>
  );
}

async function WithRules() {
  // Read the rules JSON per request, so a swapped file on the server applies immediately.
  await io();
  const rules = await loadLeagueRules("nfl");
  const clinchers = Object.fromEntries(nflFixture.referenceStandings.map((e) => [e.teamId, e.clincher]));
  return (
    <Calculator
      rules={rules}
      games={nflFixture.games}
      season={nflFixture.season}
      throughWeek={nflFixture.throughWeek}
      clinchers={clinchers}
      clincherLegend={nflFixture.clincherLegend}
      odds={Object.fromEntries(nflOdds.teams.map((t) => [t.teamId, t.makePlayoffsPct]))}
      oddsAsOf={nflOdds.sourceUpdated.slice(0, 10)}
    />
  );
}
