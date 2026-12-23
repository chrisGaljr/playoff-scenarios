import type { Metadata } from "next";
import { Suspense } from "react";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import ProfileShell from "./profile-shell";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).profile.title };
}

export default async function Page() {
  const t = (await getDictionary()).profile;
  return (
    <ProfileShell page="profile" title={t.title} intro={t.intro}>
      <Suspense fallback={<div className="card h-32" />}>
        <Profile />
      </Suspense>
    </ProfileShell>
  );
}

/** Display only; everything here is edited under /profile/settings. */
async function Profile() {
  const user = await requireUser("/profile");
  return (
    <section className="card flex items-center gap-5 p-6">
      <span className="disp flex h-16 w-16 flex-none items-center justify-center rounded-full bg-[var(--hl)] text-[32px] text-[#0b1530]" aria-hidden="true">
        {user.displayName.slice(0, 1)}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="truncate text-[20px] font-semibold">{user.displayName}</h2>
        <p className="truncate text-[14px] text-[var(--ink2)]">{user.email}</p>
      </div>
    </section>
  );
}
