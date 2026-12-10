import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { loadLeagueRules } from "@/lib/rules/load";
import { nflFixture, nflOdds } from "@/lib/nfl/fixture";
import Calculator from "./calculator";
import ThemeToggle from "./theme-toggle";

export const metadata: Metadata = {
  title: "NFL",
  description: "NFL standings calculator and playoff scenario finder",
};

export default function Page() {
  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <header
        className="text-white"
        style={{
          background:
            "repeating-linear-gradient(90deg, rgba(255,255,255,.045) 0 1px, transparent 1px 7px), linear-gradient(180deg, #1e3a8a 0%, #0f2560 100%)",
        }}
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-7 gap-y-3.5 px-6 py-3.5">
          <a href="#standings" className="flex flex-col gap-[3px] text-white no-underline">
            <span className="disp hdr-title text-[27px] tracking-[.02em]">Playoff Scenarios</span>
            <span className="text-[10.5px] font-semibold uppercase tracking-[.18em] text-white/70">Stats desk</span>
          </a>
          <nav aria-label="League" className="flex gap-1 rounded-full bg-black/20 p-1">
            <a className="tab" href="/nfl" aria-current="page">NFL</a>
          </nav>
          <div className="flex-1" />
          <div className="flex items-center gap-4">
            <span className="text-xs font-semibold uppercase tracking-[.1em] text-white/80">
              Final through Wk {nflFixture.throughWeek} · {nflFixture.season} season
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <Suspense fallback={<p className="mx-auto w-full max-w-[1440px] p-6">Loading rules…</p>}>
        <WithRules />
      </Suspense>

      <footer className="mt-4 border-t border-[var(--line)] bg-[var(--panel)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-5">
          <div className="flex flex-col gap-1">
            <span className="disp text-lg">Playoff Scenarios</span>
            <span className="text-[12.5px] text-[var(--ink3)]">
              A side project by cg · {nflFixture.season} season snapshot, saved {nflFixture.fetchedAt.slice(0, 10)}
            </span>
          </div>
          <nav aria-label="Social" className="flex flex-wrap gap-2">
            <a className="btn btn-ghost" href="https://github.com/chrisGaljr/playoff-scenarios" target="_blank" rel="noopener">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 7l-5 5 5 5" />
                <path d="M16 7l5 5-5 5" />
              </svg>
              GitHub
            </a>
            <a className="btn btn-ghost" href="https://cg-dev.hu/" target="_blank" rel="noopener">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18" />
                <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z" />
              </svg>
              Portfolio
            </a>
          </nav>
        </div>
      </footer>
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
