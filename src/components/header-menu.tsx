"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A button in the header that opens a panel. Built on <details>, so it opens
 * without JavaScript; the script adds closing on Escape, on a press or focus
 * outside, and after picking a link or submitting a form.
 */
export default function HeaderMenu({ trigger, label, className = "", triggerClassName = "", panelClassName = "", children }: {
  trigger: ReactNode;
  /** Accessible name, needed when the trigger has no text. */
  label?: string;
  className?: string;
  triggerClassName?: string;
  panelClassName?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => {
    if (ref.current) ref.current.open = false;
  };

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", onDown);
    // The header survives navigation, so the back button would leave the menu open.
    window.addEventListener("popstate", close);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("popstate", close);
    };
  }, []);

  return (
    <details
      ref={ref}
      className={`group/menu ${className}`}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !ref.current?.open) return;
        close();
        ref.current.querySelector("summary")?.focus();
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close();
      }}
      onClick={(e) => {
        if ((e.target as Element).closest("a")) close();
      }}
      onSubmit={close}
    >
      <summary aria-label={label} title={label} className={`hdr-trigger ${triggerClassName}`}>
        {trigger}
      </summary>
      <div className={`hdr-panel ${panelClassName}`}>{children}</div>
    </details>
  );
}

export function MenuChevron() {
  return (
    <svg className="flex-none transition-transform duration-150 group-open/menu:rotate-180" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
