import type { Metadata } from "next";
import { Suspense } from "react";
import { joinLeague } from "@/actions/leagues";
import { AuthCard } from "@/components/auth-card";
import AuthButtons from "@/components/auth-buttons";
import { LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import JoinButton from "../../leagues/join-button";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).join.metaTitle };
}

export default async function Page(props: PageProps<"/[lang]/join/[code]">) {
  const t = (await getDictionary()).join;
  return (
    <Suspense fallback={<AuthCard eyebrow={t.eyebrow} title={t.metaTitle}><div className="h-24" /></AuthCard>}>
      <Invite params={props.params} />
    </Suspense>
  );
}

async function Invite({ params }: { params: PageProps<"/[lang]/join/[code]">["params"] }) {
  const [{ code }, dict] = await Promise.all([params, getDictionary()]);
  const t = dict.join;
  const supabase = await createClient();
  const [{ data }, user] = await Promise.all([
    /^[A-Za-z0-9]{1,64}$/.test(code) ? supabase.rpc("league_by_invite", { p_code: code }) : Promise.resolve({ data: [] }),
    getCurrentUser(),
  ]);
  const league = data?.[0];

  if (!league) {
    return (
      <AuthCard eyebrow={t.badEyebrow} title={t.badTitle}>
        <p className="text-[14px] text-[var(--ink2)]">{t.badBody}</p>
        <LocaleLink className="btn btn-primary self-start" href="/leagues">{t.seeLeagues}</LocaleLink>
      </AuthCard>
    );
  }

  const alreadyIn = user
    ? !!(await supabase.from("league_members").select("user_id").eq("league_id", league.id).eq("user_id", user.id).maybeSingle()).data
    : false;
  const n = Number(league.member_count);

  return (
    <AuthCard eyebrow={t.eyebrow} title={league.name}>
      {league.description && <p className="text-[14.5px] text-[var(--ink2)]">{league.description}</p>}
      <p className="text-[13px] text-[var(--ink3)]">{t.runBy(league.owner_name, dict.common.players(n))}</p>
      {alreadyIn ? (
        <LocaleLink className="btn btn-primary self-start" href={`/leagues/${league.id}`}>{t.alreadyIn}</LocaleLink>
      ) : user ? (
        n >= 50 ? (
          <p role="alert" className="text-[14px] text-[var(--down-ink)]">{t.full}</p>
        ) : (
          <JoinButton action={joinLeague.bind(null, { code })} label={t.joinNamed(league.name)} />
        )
      ) : (
        <AuthButtons returnTo={`/join/${code}`} signUpLabel={t.signUpToJoin} />
      )}
    </AuthCard>
  );
}
