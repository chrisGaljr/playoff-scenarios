import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PicksBoard from "@/components/picks/picks-board";
import PicksEditor from "@/components/picks/picks-editor";
import SeasonPicker from "@/components/season-picker";
import { LocaleLink } from "@/i18n/client";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { getPickSeasons, getPlayoffs, getSavedPicks } from "@/lib/picks/get-picks";
import { isPickSport, pickSports, progress } from "@/lib/picks/picks";
import { bracketState, pickBracketSeason } from "@/lib/seasons";

type Props = PageProps<"/[lang]/profile/brackets/[sport]">;

export function generateStaticParams() {
  return pickSports.map((sport) => ({ sport }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sport } = await params;
  return isPickSport(sport) ? { title: (await getDictionary()).picks.metaTitle[sport] } : {};
}

export default async function Page({ params, searchParams }: Props) {
  // The sport comes from the URL, so it is read inside <Suspense>: both sports share one prefetched shell.
  const t = (await getDictionary()).picks;
  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-10 sm:px-6">
      <LocaleLink className="link self-start text-[14px]" href="/profile/brackets">{t.back}</LocaleLink>
      <div className="flex flex-col gap-2">
        <span className="eyebrow min-h-[17px]">
          <Suspense fallback={null}><Eyebrow params={params} /></Suspense>
        </span>
        <h1 className="disp pagetitle text-[44px]">{t.title}</h1>
      </div>
      <Suspense fallback={<div className="card h-[620px]" />}>
        <MyBracket params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Eyebrow({ params }: { params: Props["params"] }) {
  const [{ sport }, t] = await Promise.all([params, getDictionary()]);
  return isPickSport(sport) ? t.picks.eyebrow[sport] : null;
}

async function MyBracket({ params, searchParams }: { params: Props["params"]; searchParams: Props["searchParams"] }) {
  const [{ sport }, { season: requested }, dict, locale] = await Promise.all([params, searchParams, getDictionary(), getLocale()]);
  if (!isPickSport(sport)) notFound();
  const query = typeof requested === "string" ? `?season=${encodeURIComponent(requested)}` : "";
  const user = await requireUser(`/profile/brackets/${sport}${query}`);
  const t = dict.picks;
  const message = (text: string) => <p className="card p-6 text-[14px] text-[var(--ink2)]">{text}</p>;

  let seasons, season, playoffs, picks;
  try {
    seasons = await getPickSeasons(sport);
    season = pickBracketSeason(seasons, requested);
    if (!season) return message(t.noSeason);
    playoffs = await getPlayoffs(season);
    picks = playoffs && (await getSavedPicks(playoffs.field, season.id, user.id));
  } catch (error) {
    console.error(`Loading a player's ${sport} bracket failed`, error);
    return <p role="alert" className="card p-6 text-[14px] text-[var(--down-ink)]">{t.loadFailed}</p>;
  }

  const open = bracketState(season.bracket_locks_at) === "open";
  return (
    <>
      <SeasonPicker seasons={seasons} current={season.id} basePath={`/profile/brackets/${sport}`} label={t.season} />
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="sec">{season.label}</h2>
        <span className={`chip ${open ? "chip-up" : "chip-plain"}`}>{open ? dict.myBrackets.open : dict.myBrackets.locked}</span>
        {open && <span className="text-[13px] text-[var(--ink2)]">{dict.myBrackets.locksAt(dateTime(season.bracket_locks_at!, locale))}</span>}
      </div>
      {!playoffs || !picks ? (
        message(t.notReady[sport])
      ) : open ? (
        <>
          <p className="max-w-[760px] text-[14px] text-[var(--ink2)]">{t.help[sport]}</p>
          <PicksEditor key={season.id} field={playoffs.field} seasonId={season.id} initial={picks} />
        </>
      ) : Object.keys(picks).length === 0 ? (
        message(t.lockedNone)
      ) : (
        <>
          {!progress(sport, picks).complete && message(t.lockedUnfinished)}
          <div className="lg:pb-32">
            <PicksBoard field={playoffs.field} picks={picks} results={playoffs.results} championLabel={t.champion} />
          </div>
        </>
      )}
    </>
  );
}
