import { Suspense } from "react";
import { signOut } from "@/actions/auth";
import { LocaleField, LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import LanguageSwitch, { LanguageSwitchView } from "./language-switch";
import NavLinks, { NavLinksView } from "./nav-links";
import ThemeToggle from "./theme-toggle";

const headerBackground =
  "repeating-linear-gradient(90deg, rgba(255,255,255,.045) 0 1px, transparent 1px 7px), linear-gradient(180deg, #1e3a8a 0%, #0f2560 100%)";

export default async function SiteHeader() {
  const t = await getDictionary();
  return (
    <header className="text-white" style={{ background: headerBackground }}>
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-7 gap-y-3.5 px-4 py-3.5 sm:px-6">
        <LocaleLink href="/" className="flex flex-col gap-[3px] text-white no-underline">
          <span className="disp hdr-title text-[27px] tracking-[.02em]">{t.meta.siteName}</span>
          <span className="text-[10.5px] font-semibold uppercase tracking-[.18em] text-white/70">{t.header.tagline}</span>
        </LocaleLink>
        <Suspense fallback={<NavLinksView pathname={null} />}>
          <NavLinks />
        </Suspense>
        <div className="flex-1" />
        <div className="flex items-center gap-3">
          <Suspense fallback={<span className="h-9 w-24" aria-hidden="true" />}>
            <AccountMenu />
          </Suspense>
          <Suspense fallback={<LanguageSwitchView pathname={null} />}>
            <LanguageSwitch />
          </Suspense>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

async function AccountMenu() {
  const [user, t] = await Promise.all([getCurrentUser(), getDictionary()]);

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <LocaleLink className="tab" href="/login">{t.common.logIn}</LocaleLink>
        <LocaleLink className="btn btn-hl !min-h-9 !px-3.5 !text-[15px]" href="/signup">{t.common.signUp}</LocaleLink>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <LocaleLink
        href="/profile"
        className="flex items-center gap-2 rounded-full bg-black/20 py-1 pl-1 pr-3.5 text-white no-underline hover:bg-black/30"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[15px] font-bold text-[#1e3a8a]" aria-hidden="true">
          {user.displayName.slice(0, 1).toUpperCase()}
        </span>
        <span className="max-w-[140px] truncate text-[13.5px] font-semibold">{user.displayName}</span>
      </LocaleLink>
      <form action={signOut}>
        <LocaleField />
        <button className="tab cursor-pointer !px-3 !text-[14px]">{t.header.logOut}</button>
      </form>
    </div>
  );
}
