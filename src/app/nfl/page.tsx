import { Suspense } from "react";
import { io } from "next/cache";
import { loadLeagueRules } from "@/lib/rules/load";
import { nflFixture, nflOdds } from "@/lib/nfl/fixture";
import Calculator from "./calculator";

export default function Page() {
  return (
    <main className="mx-auto max-w-7xl p-4 text-sm">
      <h1 className="text-xl font-semibold">NFL standings calculator</h1>
      <p className="text-zinc-500">
        Data: {nflFixture.source}, saved {nflFixture.fetchedAt.slice(0, 10)}, final through week{" "}
        {nflFixture.throughWeek} (frozen test snapshot).
      </p>
      <Suspense fallback={<p className="mt-4">Loading rules…</p>}>
        <WithRules />
      </Suspense>
    </main>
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
      clinchers={clinchers}
      clincherLegend={nflFixture.clincherLegend}
      odds={Object.fromEntries(nflOdds.teams.map((t) => [t.teamId, t.makePlayoffsPct]))}
      oddsAsOf={nflOdds.sourceUpdated.slice(0, 10)}
    />
  );
}
