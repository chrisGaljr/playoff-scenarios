import { Suspense } from "react";
import { signOut } from "@/actions/auth";
import { LocaleField, LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { AccountIcon, accountLinks, adminLink } from "./account-links";
import AdminOnly from "./admin-only";
import HeaderMenu from "./header-menu";
import NavDrawer from "./nav-drawer";
import NavLinks, { NavLinksView } from "./nav-links";

/** Site links on the left (in a drawer below `md`), account on the right. */
export default function SiteHeader() {
  return (
    <header className="relative z-40 bg-[#14296b] text-white">
      <div className="mx-auto flex h-[60px] max-w-[1440px] items-center gap-6 px-4 sm:px-6 lg:gap-8">
        <NavDrawer logo={<Logo />}>
          <Suspense fallback={<NavLinksView variant="menu" pathname={null} />}>
            <NavLinks variant="menu" />
          </Suspense>
        </NavDrawer>

        <div className="hidden items-center gap-6 self-stretch md:flex lg:gap-8">
          <Logo />
          <Suspense fallback={<NavLinksView variant="bar" pathname={null} />}>
            <NavLinks variant="bar" />
          </Suspense>
        </div>

        <div className="hdr-account ml-auto min-w-0">
          <Suspense fallback={null}>
            <Account />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function Logo() {
  const t = await getDictionary();
  return (
    <LocaleLink href="/" className="disp text-[26px] tracking-[.02em] text-white no-underline">
      {t.meta.siteName}
    </LocaleLink>
  );
}

/** Name and avatar opening the profile pages, or log in / sign up for guests. */
async function Account() {
  const [user, t] = await Promise.all([getCurrentUser(), getDictionary()]);

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <LocaleLink className="hdr-login" href="/login">{t.common.logIn}</LocaleLink>
        <LocaleLink className="btn btn-hl !min-h-9 whitespace-nowrap !px-3.5 !text-[15px]" href="/signup">{t.common.signUp}</LocaleLink>
      </div>
    );
  }

  return (
    <HeaderMenu
      label={`${user.displayName}, ${t.header.account}`}
      className="relative"
      triggerClassName="min-h-11 gap-2.5 rounded-lg"
      panelClassName="right-0 min-w-48"
      trigger={
        <>
          <span className="max-w-40 truncate text-[14px] font-semibold">{user.displayName}</span>
          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[var(--hl)] text-[15px] font-bold text-[#0b1530]" aria-hidden="true">
            {user.displayName.slice(0, 1).toUpperCase()}
          </span>
        </>
      }
    >
      {accountLinks.map(({ key, href }) => (
        <LocaleLink key={key} className="hdr-item" href={href}>
          <AccountIcon name={key} />
          {t.header[key]}
        </LocaleLink>
      ))}
      <AdminOnly>
        <LocaleLink className="hdr-item" href={adminLink.href}>
          <AccountIcon name={adminLink.key} />
          {t.header[adminLink.key]}
        </LocaleLink>
      </AdminOnly>
      <form action={signOut}>
        <LocaleField />
        <button className="hdr-item">
          <AccountIcon name="logOut" />
          {t.header.logOut}
        </button>
      </form>
    </HeaderMenu>
  );
}
