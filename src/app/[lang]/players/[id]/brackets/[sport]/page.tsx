import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PicksBoard from "@/components/picks/picks-board";
import { LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import { getPickSeasons, getPlayoffs, getSavedPicks } from "@/lib/picks/get-picks";
import { isPickSport, progress } from "@/lib/picks/picks";
import { bracketState, pickBracketSeason } from "@/lib/seasons";
import { createClient } from "@/lib/supabase/server";

type Props = PageProps<"/[lang]/players/[id]/brackets/[sport]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).picks.player.metaTitle };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Another player's complete bracket, read-only. Open to everyone once picks are locked. */
export default async function Page({ params, searchParams }: Props) {
  const t = (await getDictionary()).picks.player;
  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-10 sm:px-6">
      <LocaleLink className="link self-start text-[14px]" href="/leaderboard">{t.back}</LocaleLink>
      <Suspense fallback={<div className="card h-[620px]" />}>
        <PlayerBracket params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PlayerBracket({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ id, sport }, { season: requested }, dict] = await Promise.all([params, searchParams, getDictionary()]);
  if (!UUID.test(id) || !isPickSport(sport)) notFound();
  const t = dict.picks;

  const supabase = await createClient();
  let player, season, playoffs, picks;
  try {
    const { data, error } = await supabase.from("profiles").select("display_name").eq("id", id).maybeSingle();
    if (error) throw error;
    player = data;
    season = pickBracketSeason(await getPickSeasons(sport), requested);
    if (player && season && bracketState(season.bracket_locks_at) === "locked") {
      playoffs = await getPlayoffs(season);
      picks = playoffs && (await getSavedPicks(playoffs.field, season.id, id));
    }
  } catch (error) {
    console.error(`Loading another player's ${sport} bracket failed`, error);
    return <p role="alert" className="card p-6 text-[14px] text-[var(--down-ink)]">{t.loadFailed}</p>;
  }
  if (!player) notFound();

  const locked = season && bracketState(season.bracket_locks_at) === "locked";
  return (
    <>
      <div className="flex flex-col gap-2">
        <span className="eyebrow">{season?.label ?? t.eyebrow[sport]}</span>
        <h1 className="disp pagetitle text-[44px]">{t.player.title(player.display_name)}</h1>
      </div>
      {playoffs && picks && progress(sport, picks).complete ? (
        <div className="lg:pb-32">
          <PicksBoard field={playoffs.field} picks={picks} results={playoffs.results} championLabel={t.theirChampion} />
        </div>
      ) : (
        <p className="card p-6 text-[14px] text-[var(--ink2)]">{season && !locked ? t.player.open : t.player.none}</p>
      )}
    </>
  );
}
