import { getDictionary } from "@/i18n/server";

export default async function SiteFooter() {
  const t = await getDictionary();
  return (
    <footer className="mt-auto border-t border-[var(--line)] bg-[var(--panel)]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-5 sm:px-6">
        <div className="flex flex-col gap-1">
          <span className="disp text-lg">{t.meta.siteName}</span>
          <span className="text-[12.5px] text-[var(--ink3)]">{t.footer.tagline}</span>
        </div>
        <nav aria-label={t.footer.social} className="flex flex-wrap gap-2">
          <a className="btn btn-ghost" href="https://github.com/chrisGaljr/playoff-scenarios" target="_blank" rel="noopener">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 7l-5 5 5 5" />
              <path d="M16 7l5 5-5 5" />
            </svg>
            GitHub
          </a>
          <a className="btn btn-ghost" href="https://cg-dev.hu/" target="_blank" rel="noopener">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18" />
              <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z" />
            </svg>
            Portfolio
          </a>
        </nav>
      </div>
    </footer>
  );
}
