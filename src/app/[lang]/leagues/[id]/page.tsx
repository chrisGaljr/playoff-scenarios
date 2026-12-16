import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import SeasonPicker from "@/components/season-picker";
import StandingsTable from "@/components/standings-table";
import { LocaleLink } from "@/i18n/client";
import { getDictionary, getLocale } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { getSeasons } from "@/lib/get-seasons";
import { pickSeason } from "@/lib/seasons";
import { createClient } from "@/lib/supabase/server";
import { deleteLeague, joinLeague, leaveLeague, removeMember, rotateInvite, updateLeague } from "@/actions/leagues";
import ConfirmButton from "../confirm-button";
import CopyInvite from "../copy-invite";
import JoinButton from "../join-button";
import LeagueForm from "../league-form";
import AuthButtons from "@/components/auth-buttons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).league.metaTitle };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Page(props: PageProps<"/[lang]/leagues/[id]">) {
  const t = await getDictionary();
  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-4 py-10 sm:px-6">
      <LocaleLink className="link self-start text-[14px]" href="/leagues">{t.league.back}</LocaleLink>
      <Suspense fallback={<div className="card h-96" />}>
        <LeagueView params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function LeagueView({ params, searchParams }: {
  params: PageProps<"/[lang]/leagues/[id]">["params"];
  searchParams: PageProps<"/[lang]/leagues/[id]">["searchParams"];
}) {
  const [{ id }, { season: requested }, t, locale] = await Promise.all([params, searchParams, getDictionary(), getLocale()]);
  const l = t.league;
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
          <span className="eyebrow">{l.eyebrow}</span>
          {league.is_public ? (
            <span className="chip chip-navy">{t.common.public}</span>
          ) : (
            <span className="chip chip-plain">{t.common.private}</span>
          )}
        </div>
        <h1 className="disp pagetitle break-words text-[44px]">{league.name}</h1>
        {league.description && <p className="max-w-[720px] text-[15px] text-[var(--ink2)]">{league.description}</p>}
        <p className="text-[13px] text-[var(--ink3)]">{l.runBy(names.get(league.owner_id) ?? l.someone, memberIds.length)}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          {season && <SeasonPicker seasons={seasons} current={season.id} basePath={`/leagues/${id}`} label={t.leaderboard.season} />}
          <section className="card overflow-hidden" aria-labelledby="board">
            <div className="border-b border-[var(--line)] p-4">
              <h2 id="board" className="sec">{season ? season.label : l.standings}</h2>
            </div>
            {season ? (
              <StandingsTable rows={rows ?? []} me={user?.id} caption={`${league.name}, ${season.label}`} t={t} locale={locale} />
            ) : (
              <p className="p-6 text-[14px] text-[var(--ink2)]">{l.noSeasons}</p>
            )}
          </section>
          <p className="text-[12.5px] text-[var(--ink3)]">{l.boardNote}</p>
        </div>

        <aside className="flex flex-col gap-4">
          {!isMember && league.is_public && (
            <section className="card flex flex-col gap-3 p-5">
              <h2 className="sec">{l.join}</h2>
              {user ? (
                <JoinButton action={joinLeague.bind(null, { leagueId: id })} />
              ) : (
                <AuthButtons returnTo={`/leagues/${id}`} />
              )}
            </section>
          )}

          {isMember && (
            <section className="card flex flex-col gap-3 p-5" aria-labelledby="invite">
              <h2 id="invite" className="sec">{l.invite}</h2>
              <p className="text-[13.5px] text-[var(--ink2)]">{l.inviteHint}</p>
              <CopyInvite code={league.invite_code} />
              {isOwner && (
                <ConfirmButton
                  action={rotateInvite.bind(null, id)}
                  question={l.newLinkConfirm}
                  className="lnk self-start text-[13px]"
                >
                  {l.newLink}
                </ConfirmButton>
              )}
            </section>
          )}

          <section className="card flex flex-col gap-3 p-5" aria-labelledby="members">
            <h2 id="members" className="sec">{l.players}</h2>
            <ul className="flex flex-col">
              {memberIds.map((uid) => (
                <li key={uid} className="flex min-h-10 items-center justify-between gap-2 border-b border-[var(--line)] last:border-0">
                  <span className="truncate text-[14px]">
                    {names.get(uid) ?? t.common.player}
                    {uid === league.owner_id && <span className="chip chip-hl ml-2">{t.common.owner}</span>}
                    {uid === user?.id && uid !== league.owner_id && <span className="chip chip-navy ml-2">{t.common.you}</span>}
                  </span>
                  {isOwner && uid !== user?.id && (
                    <ConfirmButton
                      action={removeMember.bind(null, id, uid)}
                      question={l.removeConfirm(names.get(uid) ?? t.common.player)}
                      className="lnk text-[12.5px]"
                    >
                      {l.remove}
                    </ConfirmButton>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {isOwner && (
            <section className="card flex flex-col gap-4 p-5" aria-labelledby="settings">
              <h2 id="settings" className="sec">{l.settings}</h2>
              <LeagueForm action={updateLeague.bind(null, id)} initial={league} submitLabel={t.common.save} />
              <div className="border-t border-[var(--line)] pt-4">
                <ConfirmButton
                  action={deleteLeague.bind(null, id)}
                  question={l.deleteConfirm(league.name)}
                  className="lnk text-[13px] !text-[var(--down-ink)]"
                >
                  {l.delete}
                </ConfirmButton>
              </div>
            </section>
          )}

          {isMember && !isOwner && (
            <ConfirmButton
              action={leaveLeague.bind(null, id)}
              question={l.leaveConfirm(league.name)}
              className="lnk self-start text-[13px] !text-[var(--down-ink)]"
            >
              {l.leave}
            </ConfirmButton>
          )}
        </aside>
      </div>
    </>
  );
}
