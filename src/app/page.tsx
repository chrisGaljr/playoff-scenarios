import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";

const sections = [
  {
    title: "NFL scenarios",
    body: "Pick the rest of the season and see the standings, seeds and every path into the playoffs.",
    href: "/nfl",
    ready: true,
  },
  {
    title: "Game picks",
    body: "Bet play money on moneylines and spreads. Your bankroll resets every season.",
    ready: false,
  },
  {
    title: "Playoff brackets",
    body: "Call every series before the playoffs lock. Later rounds and underdogs are worth more.",
    ready: false,
  },
  {
    title: "Leagues",
    body: "Invite friends with a link and race them on your own leaderboard.",
    href: "/leagues",
    ready: true,
  },
];

export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14">
      <section className="flex flex-col gap-4">
        <span className="eyebrow">NBA · NFL · Champions League · College football</span>
        <h1 className="disp pagetitle text-[52px]">Call it before it happens</h1>
        <p className="max-w-[620px] text-[16px] text-[var(--ink2)]">
          Tippelde is a free prediction game. Pick games with play money, fill out playoff brackets and
          work out what your team needs to get in.
        </p>
        <Suspense fallback={<div className="h-11" />}>
          <Greeting />
        </Suspense>
      </section>

      <section aria-label="What you can do" className="grid gap-4 sm:grid-cols-2">
        {sections.map((s) => (
          <article key={s.title} className="card flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="sec">{s.title}</h2>
              {!s.ready && <span className="chip chip-plain">Coming soon</span>}
            </div>
            <p className="text-[14px] text-[var(--ink2)]">{s.body}</p>
            {s.ready && s.href && (
              <Link className="lc primary mt-auto" href={s.href}>
                Open <span aria-hidden="true">→</span>
              </Link>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}

async function Greeting() {
  const user = await getCurrentUser();

  if (user) {
    return <p className="text-[15px] font-semibold">Welcome back, {user.displayName}.</p>;
  }
  return (
    <div className="flex flex-wrap gap-3">
      <Link className="btn btn-primary" href="/signup">Create free account</Link>
      <Link className="btn btn-ghost !min-h-11 !text-[16px]" href="/login">Log in</Link>
    </div>
  );
}
