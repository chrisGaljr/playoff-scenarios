import { Suspense } from "react";
import { signOut } from "@/actions/auth";
import { LocaleField, LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import HeaderMenu from "./header-menu";
import NavDrawer from "./nav-drawer";
import NavLinks, { NavLinksView } from "./nav-links";

const accountLinks = [
  { key: "profile", href: "/profile" },
  { key: "brackets", href: "/profile/brackets" },
  { key: "betslip", href: "/profile/betslip" },
  { key: "settings", href: "/profile/settings" },
] as const;

const accountIcons = {
  profile: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
  brackets: "M3 4h6v6H3M3 14h6v6H3M9 7h6v10H9M15 12h6",
  betslip: "M5 3v18l2.5-1.5L10 21l2-1.5 2 1.5 2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5zM9 10h6M9 14h6",
  settings: "M4 7h9M19 7h1M4 17h1M11 17h9M16 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  logOut: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
};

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

function AccountIcon({ name }: { name: keyof typeof accountIcons }) {
  return (
    <svg className="flex-none text-[var(--ink3)]" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={accountIcons[name]} />
    </svg>
  );
}
