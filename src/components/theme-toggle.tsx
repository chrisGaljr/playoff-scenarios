"use client";

import { useDictionary } from "@/i18n/client";

/** Switches `.dark` on <html> and remembers it; the icon swaps by CSS, so no hydration mismatch. */
export default function ThemeToggle() {
  const t = useDictionary();
  return (
    <button
      aria-label={t.header.themeToggle}
      title={t.header.themeToggle}
      onClick={() => {
        const dark = document.documentElement.classList.toggle("dark");
        try {
          localStorage.setItem("theme", dark ? "dark" : "light");
        } catch {}
      }}
      className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-white/30 bg-white/10 text-white"
    >
      <svg className="theme-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg className="theme-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
    </button>
  );
}
