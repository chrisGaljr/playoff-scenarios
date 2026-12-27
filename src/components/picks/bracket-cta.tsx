import { LocaleLink } from "@/i18n/client";
import { getDictionary, getLocale } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { getOpenBracket } from "@/lib/picks/get-picks";
import type { PickSport } from "@/lib/picks/picks";

/**
 * Prompt to fill out (or finish) a bracket, shown while picks are open and the
 * visitor has no complete one. Reads the session: wrap it in <Suspense>.
 */
export default async function BracketCta({ sport }: { sport: PickSport }) {
  const [user, dict, locale] = await Promise.all([getCurrentUser(), getDictionary(), getLocale()]);
  let open;
  try {
    open = await getOpenBracket(sport, user?.id);
  } catch (error) {
    // Only a prompt: the page works without it.
    console.error(`Checking for an open ${sport} bracket failed`, error);
    return null;
  }
  if (!open) return null;

  const t = dict.picks.cta;
  const { season, started } = open;
  return (
    <section className="card flex flex-wrap items-center justify-between gap-4 border-l-4 !border-l-[var(--hl)] p-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-[17px] font-semibold">{started ? t.finish(season.label) : t.fill(season.label)}</h2>
        <p className="text-[13px] text-[var(--ink2)]">{dict.myBrackets.locksAt(dateTime(season.bracket_locks_at!, locale))}</p>
      </div>
      <LocaleLink className="btn btn-hl" href={`/profile/brackets/${sport}?season=${encodeURIComponent(season.id)}`}>
        {started ? t.buttonFinish : t.button}
      </LocaleLink>
    </section>
  );
}
