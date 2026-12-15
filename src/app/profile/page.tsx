import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormNotice } from "@/components/auth-card";
import { requireUser } from "@/lib/auth";
import NameForm from "./name-form";

export const metadata: Metadata = { title: "Profile" };

export default function Page(props: PageProps<"/profile">) {
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <span className="eyebrow">Your account</span>
        <h1 className="disp pagetitle text-[44px]">Profile</h1>
      </div>
      <Suspense fallback={<div className="card h-64" />}>
        <Profile searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Profile({ searchParams }: { searchParams: PageProps<"/profile">["searchParams"] }) {
  const user = await requireUser("/profile");
  const { password } = await searchParams;

  return (
    <>
      {password === "updated" && <FormNotice message="Your password was changed." />}
      <section className="card flex flex-col gap-5 p-6" aria-labelledby="details">
        <h2 id="details" className="sec">Details</h2>
        <NameForm displayName={user.displayName} />
        <dl className="flex flex-col gap-1">
          <dt className="text-[12px] font-semibold uppercase tracking-[.08em] text-[var(--ink2)]">Email</dt>
          <dd className="text-[15px]">{user.email}</dd>
        </dl>
        <Link className="link self-start text-[14px]" href="/account/password">Change password</Link>
      </section>
    </>
  );
}
