import type { Metadata } from "next";
import { Suspense } from "react";
import { createSeason, updateSeason } from "@/actions/admin";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireAdmin } from "@/lib/auth";
import { count } from "@/lib/format";
import { blankSeason, seasonValues } from "@/lib/season-form";
import { createClient } from "@/lib/supabase/server";
import ProfileShell from "../profile-shell";
import SeasonForm from "./season-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.title, robots: { index: false } };
}

export default function Page() {
  // The frame is inside the boundary too, so nobody else sees it before the 404.
  return (
    <Suspense fallback={<main className="min-h-96" />}>
      <Admin />
    </Suspense>
  );
}

async function Admin() {
  await requireAdmin("/profile/admin");
  const t = (await getDictionary()).admin;
  return (
    <ProfileShell page="admin" title={t.title} intro={t.intro}>
      <p className="text-[12.5px] text-[var(--ink3)]">{t.utcNote}</p>
      <details className="card">
        <summary className="cursor-pointer p-6 text-[15px] font-semibold">{t.newSeason}</summary>
        <div className="px-6 pb-6">
          <SeasonForm action={createSeason} initial={blankSeason} submitLabel={t.create} />
        </div>
      </details>
      <Suspense fallback={<div className="card h-96" />}>
        <Seasons />
      </Suspense>
    </ProfileShell>
  );
}

async function Seasons() {
  const [supabase, dict, locale] = await Promise.all([createClient(), getDictionary(), getLocale()]);
  const t = dict.admin;
  const { data: seasons, error } = await supabase
    .from("seasons")
    .select("id, label, starts_at, ends_at, starting_bankroll, min_stake, max_stake, bracket_locks_at")
    .order("starts_at", { ascending: false });

  if (error) {
    console.error("Loading the seasons for the admin page failed", error);
    return <p role="alert" className="card p-6 text-[14px] text-[var(--down-ink)]">{t.loadFailed}</p>;
  }
  if (seasons.length === 0) {
    return <p className="card p-6 text-[14px] text-[var(--ink2)]">{t.noSeasons}</p>;
  }

  // Counted by the database, because reading the rows stops at 1,000.
  const players = await Promise.all(
    seasons.map((s) =>
      supabase.from("season_entries").select("season_id", { count: "exact", head: true }).eq("season_id", s.id),
    ),
  );

  return (
    <>
      {seasons.map((season, i) => {
        const joined = players[i].count;
        return (
          <section key={season.id} className="card flex flex-col gap-5 p-6" aria-labelledby={`season-${season.id}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 id={`season-${season.id}`} className="sec">{season.label}</h2>
                <p className="text-[12.5px] text-[var(--ink3)]">{season.id}</p>
              </div>
              <span className="chip chip-plain">{t.joined(joined === null ? "–" : count(joined, locale))}</span>
            </div>
            <SeasonForm action={updateSeason.bind(null, season.id)} initial={seasonValues(season)} submitLabel={dict.common.save} />
          </section>
        );
      })}
    </>
  );
}
