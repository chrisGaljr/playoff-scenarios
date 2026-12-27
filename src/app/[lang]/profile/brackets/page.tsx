import type { Metadata } from "next";
import { Suspense } from "react";
import { LocaleLink } from "@/i18n/client";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { dateTime, money } from "@/lib/format";
import { isPickSport, slotsOf } from "@/lib/picks/picks";
import { bracketState } from "@/lib/seasons";
import type { Sport } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import ProfileShell from "../profile-shell";

/** Sports with a playoff bracket page. */
const bracketPages: Partial<Record<Sport, string>> = { nfl: "/nfl/bracket", nba: "/nba/bracket" };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).myBrackets.title };
}

export default async function Page() {
  const t = (await getDictionary()).myBrackets;
  return (
    <ProfileShell page="brackets" title={t.title} intro={t.intro}>
      <Suspense fallback={<div className="card h-72" />}>
        <Brackets />
      </Suspense>
    </ProfileShell>
  );
}

async function Brackets() {
  const [user, dict, locale] = await Promise.all([requireUser("/profile/brackets"), getDictionary(), getLocale()]);
  const t = dict.myBrackets;
  const supabase = await createClient();
  const [seasons, picks] = await Promise.all([
    supabase.from("seasons").select("id, sport, label, bracket_locks_at").order("starts_at", { ascending: false }),
    // Other players' picks are readable after the lock, so filter to our own.
    supabase.from("bracket_picks").select("season_id, points, games, margin").eq("user_id", user.id),
  ]);

  if (seasons.error || picks.error) {
    console.error(`Loading a player's brackets failed: ${(seasons.error ?? picks.error)?.message}`);
    return <p role="alert" className="card p-6 text-[14px] text-[var(--down-ink)]">{t.loadFailed}</p>;
  }
  if (seasons.data.length === 0) {
    return <p className="card p-6 text-[14px] text-[var(--ink2)]">{t.noSeasons}</p>;
  }

  return (
    <ul className="flex flex-col gap-4">
      {seasons.data.map((s) => {
        const mine = picks.data.filter((p) => p.season_id === s.id);
        const points = mine.reduce((sum, p) => sum + (p.points ?? 0), 0);
        const locksAt = s.bracket_locks_at;
        const state = bracketState(locksAt);
        const page = bracketPages[s.sport];
        const done = mine.filter((p) => p.games !== null || p.margin !== null).length;
        const total = isPickSport(s.sport) ? slotsOf(s.sport).length : null;
        const picksLabel =
          state === "locked" ? (mine.length > 0 ? t.seePicks : null)
          : state === "notOpen" ? null
          : mine.length === 0 ? t.fill
          : done === total ? t.edit
          : t.finish;
        return (
          <li key={s.id} className="card flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="sec">{s.label}</h2>
              <span className={`chip ${state === "open" ? "chip-up" : "chip-plain"}`}>
                {t[state]}
              </span>
            </div>
            {mine.length > 0 ? (
              <dl className="flex gap-8">
                <Stat label={t.picks} value={total === null ? money(done, locale) : `${done} / ${total}`} />
                <Stat label={t.points} value={money(points, locale)} />
              </dl>
            ) : (
              <p className="text-[14px] text-[var(--ink2)]">{state === "locked" ? t.noPicksLocked : t.noPicks}</p>
            )}
            {locksAt && state === "open" && (
              <p className="text-[12.5px] text-[var(--ink3)]">{t.locksAt(dateTime(locksAt, locale))}</p>
            )}
            <div className="mt-auto flex flex-wrap gap-2">
              {isPickSport(s.sport) && picksLabel && (
                <LocaleLink
                  className="btn btn-primary !min-h-9 !px-3 !text-[14px]"
                  href={`/profile/brackets/${s.sport}?season=${encodeURIComponent(s.id)}`}
                >
                  {picksLabel}
                </LocaleLink>
              )}
              {page && <LocaleLink className="btn btn-ghost" href={page}>{t.view}</LocaleLink>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-[12px] font-semibold uppercase tracking-[.08em] text-[var(--ink2)]">{label}</dt>
      <dd className="disp text-[26px]">{value}</dd>
    </div>
  );
}
