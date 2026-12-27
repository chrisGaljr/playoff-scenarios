import type { Metadata } from "next";
import { Suspense } from "react";
import SeasonPicker from "@/components/season-picker";
import StandingsTable from "@/components/standings-table";
import { getDictionary, getLocale } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { getSeasons } from "@/lib/get-seasons";
import { pickSeason } from "@/lib/seasons";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).leaderboard.title };
}

export default async function Page(props: PageProps<"/[lang]/leaderboard">) {
  const t = (await getDictionary()).leaderboard;
  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1 className="disp pagetitle text-[44px]">{t.title}</h1>
      </div>
      <Suspense fallback={<div className="card h-96" />}>
        <Board searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Board({ searchParams }: { searchParams: PageProps<"/[lang]/leaderboard">["searchParams"] }) {
  const [{ season: requested }, seasons, user, t, locale] = await Promise.all([
    searchParams,
    getSeasons(),
    getCurrentUser(),
    getDictionary(),
    getLocale(),
  ]);
  const season = pickSeason(seasons, requested);

  if (!season) {
    return <section className="card p-6 text-[14px] text-[var(--ink2)]">{t.leaderboard.noSeasons}</section>;
  }

  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("season_standings")
    .select("*")
    .eq("season_id", season.id)
    .order("net_worth", { ascending: false })
    .limit(200);

  return (
    <>
      <SeasonPicker seasons={seasons} current={season.id} basePath="/leaderboard" label={t.leaderboard.season} />
      <section className="card overflow-hidden" aria-labelledby="board">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[var(--line)] p-4">
          <h2 id="board" className="sec">{season.label}</h2>
          <span className="text-[12.5px] text-[var(--ink3)]">{t.leaderboard.netWorthNote}</span>
        </div>
        {error ? (
          <p role="alert" className="p-6 text-[14px] text-[var(--down-ink)]">{t.leaderboard.loadFailed}</p>
        ) : (
          <StandingsTable rows={rows ?? []} me={user?.id} caption={t.leaderboard.caption(season.label)} bracketsOf={season} t={t} locale={locale} />
        )}
      </section>
    </>
  );
}
