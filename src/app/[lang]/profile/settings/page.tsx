import type { Metadata } from "next";
import { Suspense } from "react";
import { FormNotice } from "@/components/auth-card";
import { LanguageSwitchView } from "@/components/language-switch";
import ThemeToggle from "@/components/theme-toggle";
import { LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import ProfileShell from "../profile-shell";
import NameForm from "./name-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).settings.title };
}

export default async function Page(props: PageProps<"/[lang]/profile/settings">) {
  const t = (await getDictionary()).settings;
  return (
    <ProfileShell page="settings" title={t.title} intro={t.intro}>
      <Suspense fallback={<div className="card h-64" />}>
        <Settings searchParams={props.searchParams} />
      </Suspense>
    </ProfileShell>
  );
}

async function Settings({ searchParams }: { searchParams: PageProps<"/[lang]/profile/settings">["searchParams"] }) {
  const [user, { password }, dict] = await Promise.all([requireUser("/profile/settings"), searchParams, getDictionary()]);
  const t = dict.settings;

  return (
    <>
      {password === "updated" && <FormNotice message={dict.profile.passwordUpdated} />}
      <section className="card flex flex-col gap-5 p-6" aria-labelledby="details">
        <h2 id="details" className="sec">{dict.profile.details}</h2>
        <NameForm displayName={user.displayName} />
        <dl className="flex flex-col gap-1">
          <dt className="text-[12px] font-semibold uppercase tracking-[.08em] text-[var(--ink2)]">{dict.auth.email}</dt>
          <dd className="text-[15px]">{user.email}</dd>
        </dl>
        <LocaleLink className="link self-start text-[14px]" href="/account/password">{dict.profile.changePassword}</LocaleLink>
      </section>
      <section className="card flex flex-col gap-5 p-6" aria-labelledby="preferences">
        <div className="flex flex-col gap-1.5">
          <h2 id="preferences" className="sec">{t.preferences}</h2>
          <p className="text-[12.5px] text-[var(--ink3)]">{t.preferencesHint}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[15px] font-semibold">{t.appearance}</span>
          <div className="rounded-lg border border-[var(--line)]">
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[15px] font-semibold">{dict.header.language}</span>
          <LanguageSwitchView pathname="/profile/settings" />
        </div>
      </section>
    </>
  );
}
