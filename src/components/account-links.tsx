/** The profile pages, shared by the header's account dropdown and the profile sidebar. Labels are in `t.header`. */
export const accountLinks = [
  { key: "profile", href: "/profile" },
  { key: "brackets", href: "/profile/brackets" },
  { key: "betslip", href: "/profile/betslip" },
  { key: "settings", href: "/profile/settings" },
] as const;

/** Kept apart from the others because only admins see it (wrap it in <AdminOnly>). */
export const adminLink = { key: "admin", href: "/profile/admin" } as const;

export type AccountPage = (typeof accountLinks)[number]["key"] | typeof adminLink.key;

const accountIcons = {
  profile: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
  brackets: "M3 4h6v6H3M3 14h6v6H3M9 7h6v10H9M15 12h6",
  betslip: "M5 3v18l2.5-1.5L10 21l2-1.5 2 1.5 2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5zM9 10h6M9 14h6",
  settings: "M4 7h9M19 7h1M4 17h1M11 17h9M16 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  admin: "M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6zM9 12l2 2 4-4",
  logOut: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
};

export function AccountIcon({ name, className = "text-[var(--ink3)]" }: { name: keyof typeof accountIcons; className?: string }) {
  return (
    <svg className={`flex-none ${className}`} width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={accountIcons[name]} />
    </svg>
  );
}
