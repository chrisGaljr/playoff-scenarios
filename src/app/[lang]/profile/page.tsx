import type { Metadata } from "next";
import { Suspense } from "react";
import { FormNotice } from "@/components/auth-card";
import { LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import NameForm from "./name-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).profile.title };
}

export default async function Page(props: PageProps<"/[lang]/profile">) {
  const t = (await getDictionary()).profile;
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1 className="disp pagetitle text-[44px]">{t.title}</h1>
      </div>
      <Suspense fallback={<div className="card h-64" />}>
        <Profile searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Profile({ searchParams }: { searchParams: PageProps<"/[lang]/profile">["searchParams"] }) {
  const [user, { password }, dict] = await Promise.all([requireUser("/profile"), searchParams, getDictionary()]);
  const t = dict.profile;

  return (
    <>
      {password === "updated" && <FormNotice message={t.passwordUpdated} />}
      <section className="card flex flex-col gap-5 p-6" aria-labelledby="details">
        <h2 id="details" className="sec">{t.details}</h2>
        <NameForm displayName={user.displayName} />
        <dl className="flex flex-col gap-1">
          <dt className="text-[12px] font-semibold uppercase tracking-[.08em] text-[var(--ink2)]">{dict.auth.email}</dt>
          <dd className="text-[15px]">{user.email}</dd>
        </dl>
        <LocaleLink className="link self-start text-[14px]" href="/account/password">{t.changePassword}</LocaleLink>
      </section>
    </>
  );
}
