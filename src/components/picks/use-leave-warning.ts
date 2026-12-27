import { useEffect } from "react";

/**
 * Asks before leaving the page while `active`: closing or reloading the tab,
 * following a link on the site, and the browser's back and forward buttons.
 */
export function useLeaveWarning(active: boolean, question: string) {
  useEffect(() => {
    if (!active) return;

    // Set once the visitor agreed to leave, so a full page load doesn't ask twice.
    let leaving = false;

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!leaving) e.preventDefault();
    };

    // Capture phase on the document: runs before next/link's own click handler.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (!link?.href || link.target === "_blank" || link.hasAttribute("download")) return;
      if (link.origin === location.origin && link.pathname === location.pathname && link.search === location.search) return;
      if (window.confirm(question)) {
        leaving = true;
        // Should the navigation not happen after all, warn again.
        setTimeout(() => (leaving = false), 2000);
      } else {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    // Back and forward within the site. Browsers without the Navigation API skip this one.
    const navigation = (window as { navigation?: EventTarget }).navigation;
    const onNavigate = (event: Event) => {
      const e = event as Event & { navigationType: string; destination: { sameDocument: boolean } };
      if (e.navigationType !== "traverse" || !e.cancelable || !e.destination.sameDocument) return;
      if (!window.confirm(question)) e.preventDefault();
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    navigation?.addEventListener("navigate", onNavigate);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      navigation?.removeEventListener("navigate", onNavigate);
    };
  }, [active, question]);
}
