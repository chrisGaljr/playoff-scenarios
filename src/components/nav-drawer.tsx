"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useDictionary } from "@/i18n/client";

/**
 * Mobile navigation: a menu button and a drawer that slides in from the left.
 * A modal <dialog>, so the browser handles Escape, focus and the page behind it.
 */
export default function NavDrawer({ logo, children }: { logo: ReactNode; children: ReactNode }) {
  const t = useDictionary().header;
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const close = () => ref.current?.close();
    // From this width on the links are in the bar, and a hidden modal would block the page.
    const desktop = window.matchMedia("(min-width: 48rem)");
    desktop.addEventListener("change", close);
    window.addEventListener("popstate", close);
    return () => {
      desktop.removeEventListener("change", close);
      window.removeEventListener("popstate", close);
    };
  }, []);

  return (
    <div className="md:hidden">
      <button type="button" aria-label={t.menu} aria-haspopup="dialog" className="hdr-icon -ml-2.5" onClick={() => ref.current?.showModal()}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <dialog
        ref={ref}
        aria-label={t.menu}
        className="hdr-drawer"
        onClick={(e) => {
          // The dialog itself is only hit on its backdrop; its content fills the rest.
          if (e.target === e.currentTarget || (e.target as Element).closest("a")) e.currentTarget.close();
        }}
      >
        <div className="flex min-h-full flex-col">
          <div className="flex h-[60px] flex-none items-center justify-between bg-[#14296b] pl-5 pr-2 text-white">
            {logo}
            <button type="button" aria-label={t.closeMenu} className="hdr-icon" onClick={() => ref.current?.close()}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <div className="p-2 pt-3">{children}</div>
        </div>
      </dialog>
    </div>
  );
}
