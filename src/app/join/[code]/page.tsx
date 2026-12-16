import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth-card";
import { joinLeague } from "@/app/leagues/actions";
import JoinButton from "@/app/leagues/join-button";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Join a league" };

export default function Page(props: PageProps<"/join/[code]">) {
  return (
    <Suspense fallback={<AuthCard eyebrow="You're invited" title="Join a league"><div className="h-24" /></AuthCard>}>
      <Invite params={props.params} />
    </Suspense>
  );
}

async function Invite({ params }: { params: PageProps<"/join/[code]">["params"] }) {
  const { code } = await params;
  const supabase = await createClient();
  const [{ data }, user] = await Promise.all([
    /^[A-Za-z0-9]{1,64}$/.test(code) ? supabase.rpc("league_by_invite", { p_code: code }) : Promise.resolve({ data: [] }),
    getCurrentUser(),
  ]);
  const league = data?.[0];

  if (!league) {
    return (
      <AuthCard eyebrow="Invite link" title="Link not working">
        <p className="text-[14px] text-[var(--ink2)]">
          This invite link is wrong or has been replaced by a newer one. Ask the person who sent it for a fresh link.
        </p>
        <Link className="btn btn-primary self-start" href="/leagues">See leagues</Link>
      </AuthCard>
    );
  }

  const here = `/join/${code}`;
  const alreadyIn = user
    ? !!(await supabase.from("league_members").select("user_id").eq("league_id", league.id).eq("user_id", user.id).maybeSingle()).data
    : false;
  const n = Number(league.member_count);

  return (
    <AuthCard eyebrow="You're invited" title={league.name}>
      {league.description && <p className="text-[14.5px] text-[var(--ink2)]">{league.description}</p>}
      <p className="text-[13px] text-[var(--ink3)]">
        Run by {league.owner_name} · {n} {n === 1 ? "player" : "players"}
      </p>
      {alreadyIn ? (
        <Link className="btn btn-primary self-start" href={`/leagues/${league.id}`}>You&apos;re in. Open league</Link>
      ) : user ? (
        n >= 50 ? (
          <p role="alert" className="text-[14px] text-[var(--down-ink)]">This league is full (50 players).</p>
        ) : (
          <JoinButton action={joinLeague.bind(null, { code })} label={`Join ${league.name}`} />
        )
      ) : (
        <div className="flex flex-wrap gap-2">
          <Link className="btn btn-primary" href={`/signup?next=${encodeURIComponent(here)}`}>Sign up to join</Link>
          <Link className="btn btn-ghost !min-h-11 !text-[16px]" href={`/login?next=${encodeURIComponent(here)}`}>Log in</Link>
        </div>
      )}
    </AuthCard>
  );
}
