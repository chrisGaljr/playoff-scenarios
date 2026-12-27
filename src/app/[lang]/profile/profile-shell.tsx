import type { ReactNode } from "react";
import { AccountIcon, accountLinks, adminLink, type AccountPage } from "@/components/account-links";
import AdminOnly from "@/components/admin-only";
import { LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";

/**
 * Frame of every profile page: the title on top, then the links between the
 * profile pages on the left and the content on the right. Below `lg` the links
 * stack above the content.
 */
export default async function ProfileShell({ page, title, intro, children }: {
  page: AccountPage;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  const t = await getDictionary();
  const link = ({ key, href }: { key: AccountPage; href: string }) => (
    <LocaleLink key={key} href={href} aria-current={key === page ? "page" : undefined} className="side-link">
      <AccountIcon name={key} className="" />
      {t.header[key]}
    </LocaleLink>
  );
  return (
    <main className="mx-auto flex w-full max-w-[1072px] flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="disp pagetitle text-[44px]">{title}</h1>
        <p className="text-[15px] text-[var(--ink2)]">{intro}</p>
      </div>
      <div className="flex flex-col gap-4 lg:flex-row">
        <nav aria-label={t.profile.eyebrow} className="card flex flex-col gap-0.5 p-2 lg:w-64 lg:flex-none lg:self-start">
          {accountLinks.map(link)}
          <AdminOnly>{link(adminLink)}</AdminOnly>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col gap-4">{children}</div>
      </div>
    </main>
  );
}
