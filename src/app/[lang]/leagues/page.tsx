import type { Metadata } from "next";
import { Suspense } from "react";
import { LocaleLink } from "@/i18n/client";
import type { Dictionary } from "@/i18n/dictionaries";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import type { League } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { createLeague } from "@/actions/leagues";
import AuthButtons from "@/components/auth-buttons";
import CodeEntry from "./code-entry";
import LeagueForm from "./league-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).leagues.title };
}

type LeagueCard = Pick<League, "id" | "name" | "description" | "is_public" | "owner_id">;

export default async function Page() {
  const t = (await getDictionary()).leagues;
  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-8 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1 className="disp pagetitle text-[44px]">{t.title}</h1>
        <p className="max-w-[620px] text-[15px] text-[var(--ink2)]">{t.intro}</p>
      </div>
      <Suspense fallback={<div className="card h-72" />}>
        <Leagues />
      </Suspense>
    </main>
  );
}

async function Leagues() {
  const [user, t] = await Promise.all([getCurrentUser(), getDictionary()]);
  const supabase = await createClient();

  const myIds = user
    ? ((await supabase.from("league_members").select("league_id").eq("user_id", user.id)).data ?? []).map((m) => m.league_id)
    : [];

  const [mine, open] = await Promise.all([
    myIds.length
      ? supabase.from("leagues").select("id, name, description, is_public, owner_id").in("id", myIds).order("name")
      : Promise.resolve({ data: [] as LeagueCard[] }),
    supabase
      .from("leagues")
      .select("id, name, description, is_public, owner_id")
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const myLeagues = mine.data ?? [];
  const publicLeagues = (open.data ?? []).filter((l) => !myIds.includes(l.id));
  const counts = await memberCounts([...myLeagues, ...publicLeagues].map((l) => l.id));

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-8">
        {user && (
          <section className="flex flex-col gap-3" aria-labelledby="mine">
            <h2 id="mine" className="sec">{t.leagues.yours}</h2>
            {myLeagues.length ? (
              <LeagueList leagues={myLeagues} counts={counts} ownerId={user.id} t={t} />
            ) : (
              <p className="card p-5 text-[14px] text-[var(--ink2)]">{t.leagues.noneYet}</p>
            )}
          </section>
        )}
        <section className="flex flex-col gap-3" aria-labelledby="public">
          <h2 id="public" className="sec">{t.leagues.public}</h2>
          {publicLeagues.length ? (
            <LeagueList leagues={publicLeagues} counts={counts} ownerId={user?.id} t={t} />
          ) : (
            <p className="card p-5 text-[14px] text-[var(--ink2)]">{t.leagues.noPublic}</p>
          )}
        </section>
      </div>

      <aside className="flex flex-col gap-4">
        {user ? (
          <>
            <section className="card flex flex-col gap-4 p-5" aria-labelledby="create">
              <h2 id="create" className="sec">{t.leagues.create}</h2>
              <LeagueForm action={createLeague} submitLabel={t.leagues.createSubmit} />
            </section>
            <section className="card flex flex-col gap-4 p-5" aria-labelledby="invite">
              <h2 id="invite" className="sec">{t.leagues.gotInvite}</h2>
              <CodeEntry />
            </section>
          </>
        ) : (
          <section className="card flex flex-col gap-4 p-5">
            <h2 className="sec">{t.leagues.joinTheFun}</h2>
            <p className="text-[14px] text-[var(--ink2)]">{t.leagues.logInToPlay}</p>
            <AuthButtons returnTo="/leagues" />
          </section>
        )}
      </aside>
    </div>
  );
}

async function memberCounts(ids: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!ids.length) return counts;
  const supabase = await createClient();
  const { data } = await supabase.from("league_members").select("league_id").in("league_id", ids);
  for (const { league_id } of data ?? []) counts.set(league_id, (counts.get(league_id) ?? 0) + 1);
  return counts;
}

function LeagueList({ leagues, counts, ownerId, t }: {
  leagues: LeagueCard[];
  counts: Map<string, number>;
  ownerId?: string;
  t: Dictionary;
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {leagues.map((l) => {
        const n = counts.get(l.id) ?? 0;
        return (
          <li key={l.id}>
            <LocaleLink
              href={`/leagues/${l.id}`}
              className="card flex h-full flex-col gap-2 p-4 text-[var(--ink)] no-underline transition-colors hover:border-[var(--accent-ink)]"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="disp truncate text-[20px]">{l.name}</span>
                <span className="flex shrink-0 gap-1">
                  {l.owner_id === ownerId && <span className="chip chip-hl">{t.common.owner}</span>}
                  {!l.is_public && <span className="chip chip-plain">{t.common.private}</span>}
                </span>
              </span>
              {l.description && <span className="line-clamp-2 text-[13.5px] text-[var(--ink2)]">{l.description}</span>}
              <span className="mt-auto text-[12.5px] text-[var(--ink3)]">{t.common.players(n)}</span>
            </LocaleLink>
          </li>
        );
      })}
    </ul>
  );
}
