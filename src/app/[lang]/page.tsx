import { Suspense } from "react";
import BracketCta from "@/components/picks/bracket-cta";
import { LocaleLink } from "@/i18n/client";
import type { Dictionary } from "@/i18n/dictionaries";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { pickSports } from "@/lib/picks/picks";

const sections: { key: keyof Dictionary["home"]["sections"]; href?: string }[] = [
  { key: "nfl", href: "/nfl" },
  { key: "picks" },
  { key: "brackets", href: "/profile/brackets" },
  { key: "leagues", href: "/leagues" },
];

export default async function Page() {
  const t = (await getDictionary()).home;
  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14">
      <section className="flex flex-col gap-4">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1 className="disp pagetitle text-[52px]">{t.title}</h1>
        <p className="max-w-[620px] text-[16px] text-[var(--ink2)]">{t.intro}</p>
        <Suspense fallback={<div className="h-11" />}>
          <Greeting />
        </Suspense>
      </section>

      {pickSports.map((sport) => (
        <Suspense key={sport} fallback={null}>
          <BracketCta sport={sport} />
        </Suspense>
      ))}

      <section aria-label={t.sectionsLabel} className="grid gap-4 sm:grid-cols-2">
        {sections.map(({ key, href }) => (
          <article key={key} className="card flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="sec">{t.sections[key].title}</h2>
              {!href && <span className="chip chip-plain">{t.comingSoon}</span>}
            </div>
            <p className="text-[14px] text-[var(--ink2)]">{t.sections[key].body}</p>
            {href && (
              <LocaleLink className="lc primary mt-auto" href={href}>
                {t.open} <span aria-hidden="true">→</span>
              </LocaleLink>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}

async function Greeting() {
  const [user, t] = await Promise.all([getCurrentUser(), getDictionary()]);

  if (user) {
    return <p className="text-[15px] font-semibold">{t.home.welcome(user.displayName)}</p>;
  }
  return (
    <div className="flex flex-wrap gap-3">
      <LocaleLink className="btn btn-primary" href="/signup">{t.home.createAccount}</LocaleLink>
      <LocaleLink className="btn btn-ghost !min-h-11 !text-[16px]" href="/login">{t.common.logIn}</LocaleLink>
    </div>
  );
}
