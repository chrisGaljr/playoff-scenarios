import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import SeasonPicker from "@/components/season-picker";
import StandingsTable from "@/components/standings-table";
import { getCurrentUser } from "@/lib/auth";
import { getSeasons } from "@/lib/get-seasons";
import { pickSeason } from "@/lib/seasons";
import { createClient } from "@/lib/supabase/server";
import { deleteLeague, joinLeague, leaveLeague, removeMember, rotateInvite, updateLeague } from "../actions";
import ConfirmButton from "../confirm-button";
import CopyInvite from "../copy-invite";
import JoinButton from "../join-button";
import LeagueForm from "../league-form";

export const metadata: Metadata = { title: "League" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Page(props: PageProps<"/leagues/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-4 py-10 sm:px-6">
      <Link className="link self-start text-[14px]" href="/leagues">← All leagues</Link>
      <Suspense fallback={<div className="card h-96" />}>
        <LeagueView params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function LeagueView({ params, searchParams }: {
  params: PageProps<"/leagues/[id]">["params"];
  searchParams: PageProps<"/leagues/[id]">["searchParams"];
}) {
  const [{ id }, { season: requested }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: league }, user, seasons, { data: memberRows }] = await Promise.all([
    supabase.from("leagues").select("*").eq("id", id).maybeSingle(),
    getCurrentUser(),
    getSeasons(),
    supabase.from("league_members").select("user_id, joined_at").eq("league_id", id).order("joined_at"),
  ]);
  // Private leagues are invisible to non-members, so they look the same as missing ones.
  if (!league) notFound();

  const memberIds = (memberRows ?? []).map((m) => m.user_id);
  const { data: profiles } = memberIds.length
    ? await supabase.from("profiles").select("id, display_name").in("id", memberIds)
    : { data: [] };
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));

  const isOwner = user?.id === league.owner_id;
  const isMember = !!user && memberIds.includes(user.id);
  const season = pickSeason(seasons, requested);
  const { data: rows } = season
    ? await supabase.from("league_standings").select("*").eq("league_id", id).eq("season_id", season.id)
    : { data: [] };

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">League</span>
          {league.is_public ? <span className="chip chip-navy">Public</span> : <span className="chip chip-plain">Private</span>}
        </div>
        <h1 className="disp pagetitle break-words text-[44px]">{league.name}</h1>
        {league.description && <p className="max-w-[720px] text-[15px] text-[var(--ink2)]">{league.description}</p>}
        <p className="text-[13px] text-[var(--ink3)]">
          Run by {names.get(league.owner_id) ?? "a player"} · {memberIds.length} of 50 players
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          {season && <SeasonPicker seasons={seasons} current={season.id} basePath={`/leagues/${id}`} />}
          <section className="card overflow-hidden" aria-labelledby="board">
            <div className="border-b border-[var(--line)] p-4">
              <h2 id="board" className="sec">{season ? season.label : "Standings"}</h2>
            </div>
            {season ? (
              <StandingsTable rows={rows ?? []} me={user?.id} caption={`${league.name}, ${season.label}`} />
            ) : (
              <p className="p-6 text-[14px] text-[var(--ink2)]">No seasons have started yet.</p>
            )}
          </section>
          <p className="text-[12.5px] text-[var(--ink3)]">
            Players show up here once they join the season. League members who haven&apos;t joined yet are listed on the side.
          </p>
        </div>

        <aside className="flex flex-col gap-4">
          {!isMember && league.is_public && (
            <section className="card flex flex-col gap-3 p-5">
              <h2 className="sec">Join this league</h2>
              {user ? (
                <JoinButton action={joinLeague.bind(null, { leagueId: id })} />
              ) : (
                <Link className="btn btn-primary self-start" href={`/login?next=/leagues/${id}`}>Log in to join</Link>
              )}
            </section>
          )}

          {isMember && (
            <section className="card flex flex-col gap-3 p-5" aria-labelledby="invite">
              <h2 id="invite" className="sec">Invite friends</h2>
              <p className="text-[13.5px] text-[var(--ink2)]">Anyone with this link can join.</p>
              <CopyInvite code={league.invite_code} />
              {isOwner && (
                <ConfirmButton
                  action={rotateInvite.bind(null, id)}
                  question="Make a new link? The current one will stop working."
                  className="lnk self-start text-[13px]"
                >
                  Make a new link
                </ConfirmButton>
              )}
            </section>
          )}

          <section className="card flex flex-col gap-3 p-5" aria-labelledby="members">
            <h2 id="members" className="sec">Players</h2>
            <ul className="flex flex-col">
              {memberIds.map((uid) => (
                <li key={uid} className="flex min-h-10 items-center justify-between gap-2 border-b border-[var(--line)] last:border-0">
                  <span className="truncate text-[14px]">
                    {names.get(uid) ?? "Player"}
                    {uid === league.owner_id && <span className="chip chip-hl ml-2">Owner</span>}
                    {uid === user?.id && uid !== league.owner_id && <span className="chip chip-navy ml-2">You</span>}
                  </span>
                  {isOwner && uid !== user?.id && (
                    <ConfirmButton
                      action={removeMember.bind(null, id, uid)}
                      question={`Remove ${names.get(uid) ?? "this player"} from the league?`}
                      className="lnk text-[12.5px]"
                    >
                      Remove
                    </ConfirmButton>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {isOwner && (
            <section className="card flex flex-col gap-4 p-5" aria-labelledby="settings">
              <h2 id="settings" className="sec">Settings</h2>
              <LeagueForm action={updateLeague.bind(null, id)} initial={league} submitLabel="Save" />
              <div className="border-t border-[var(--line)] pt-4">
                <ConfirmButton
                  action={deleteLeague.bind(null, id)}
                  question={`Delete ${league.name}? This can't be undone.`}
                  className="lnk text-[13px] !text-[var(--down-ink)]"
                >
                  Delete league
                </ConfirmButton>
              </div>
            </section>
          )}

          {isMember && !isOwner && (
            <ConfirmButton
              action={leaveLeague.bind(null, id)}
              question={`Leave ${league.name}?`}
              className="lnk self-start text-[13px] !text-[var(--down-ink)]"
            >
              Leave league
            </ConfirmButton>
          )}
        </aside>
      </div>
    </>
  );
}
