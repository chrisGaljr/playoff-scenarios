import type { Metadata } from "next";
import { Suspense } from "react";
import SeasonSelect from "@/components/bracket-season-select";
import BracketCta from "@/components/picks/bracket-cta";
import { getDictionary, getLocale } from "@/i18n/server";
import { seasonLabel } from "@/lib/nfl/bracket";
import { getBracket, getBracketSeasons } from "@/lib/nfl/get-bracket";
import NflTabs from "../nfl-tabs";
import BracketView from "./bracket-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = (await getDictionary()).bracket;
  return { title: t.metaTitle, description: t.metaDescription };
}

export default async function Page(props: PageProps<"/[lang]/nfl/bracket">) {
  const t = await getDictionary();
  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="eyebrow">{t.bracket.eyebrow}</span>
          <h1 className="disp pagetitle text-[44px]">{t.bracket.title}</h1>
        </div>
        <NflTabs current="bracket" t={t.nflNav} />
      </div>
      <Suspense fallback={null}>
        <BracketCta sport="nfl" />
      </Suspense>
      <Suspense fallback={<div className="card h-[560px]" aria-label={t.bracket.loading} />}>
        <SeasonBracket searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function SeasonBracket({ searchParams }: { searchParams: PageProps<"/[lang]/nfl/bracket">["searchParams"] }) {
  const [{ season: requested }, t, locale] = await Promise.all([searchParams, getDictionary(), getLocale()]);

  let seasons: number[];
  try {
    seasons = await getBracketSeasons();
  } catch (error) {
    console.error("Loading NFL bracket seasons failed", error);
    return <p role="alert" className="card p-6 text-[14px] text-[var(--down-ink)]">{t.bracket.loadFailed}</p>;
  }
  if (seasons.length === 0) {
    return <p className="card p-6 text-[14px] text-[var(--ink2)]">{t.bracket.noData}</p>;
  }

  // ?season=2024 if we have it, else the newest season.
  const asked = Number(typeof requested === "string" ? requested : NaN);
  const season = seasons.includes(asked) ? asked : seasons[0];

  let bracket;
  try {
    bracket = await getBracket(season);
  } catch (error) {
    console.error(`Loading the NFL ${season} bracket failed`, error);
    return <p role="alert" className="card p-6 text-[14px] text-[var(--down-ink)]">{t.bracket.loadFailed}</p>;
  }

  return (
    <>
      <SeasonSelect
        path="/nfl/bracket"
        label={t.bracket.season}
        current={String(season)}
        seasons={seasons.map((s) => ({ value: String(s), label: seasonLabel(s) }))}
      />
      {bracket ? (
        <BracketView bracket={bracket} t={t.bracket} locale={locale} />
      ) : (
        <p className="card p-6 text-[14px] text-[var(--ink2)]">{t.bracket.notPublished(seasonLabel(season))}</p>
      )}
    </>
  );
}
