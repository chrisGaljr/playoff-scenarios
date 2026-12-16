"use client";

// Server errors reach the browser without their message in production, so keep this generic.
export default function LeagueError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 py-10 sm:px-6">
      <h1 className="disp text-[32px]">Something went wrong</h1>
      <p role="alert" className="text-[15px] text-[var(--ink2)]">
        That didn&apos;t work. You may not have permission, or your session ended. Try again.
      </p>
      <button className="btn btn-primary self-start" onClick={retry}>Try again</button>
    </main>
  );
}
