"use client";

import { useDictionary } from "@/i18n/client";

// Server errors reach the browser without their message in production, so keep this generic.
export default function LeagueError({ retry }: { error: unknown; retry: () => void }) {
  const t = useDictionary();
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 py-10 sm:px-6">
      <h1 className="disp text-[32px]">{t.leagues.error.title}</h1>
      <p role="alert" className="text-[15px] text-[var(--ink2)]">
        {t.leagues.error.body}
      </p>
      <button className="btn btn-primary self-start" onClick={retry}>{t.common.tryAgain}</button>
    </main>
  );
}
