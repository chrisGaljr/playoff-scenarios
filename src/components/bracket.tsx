/**
 * Building blocks shared by the playoff brackets (NFL and NBA): columns of
 * cards joined by thin lines (.brk-* in globals.css), and the card's rows.
 */

/** A round's column. Every column feeds the next one; all but the first are fed. */
export function Column({ side, kind, children }: { side: "l" | "r"; kind: "first" | "middle" | "last"; children: React.ReactNode }) {
  const cls = ["brk-col", `brk-${side}`, "brk-out", kind !== "first" && "brk-in"].filter(Boolean).join(" ");
  return <div className={cls}>{children}</div>;
}

/** Two slots that feed the same next-round slot, joined by a line (one slot: no join). */
export function Pair({ children }: { children: React.ReactNode[] | React.ReactNode }) {
  const join = Array.isArray(children) && children.length === 2;
  return <div className={`brk-pair ${join ? "brk-join" : ""}`}>{children}</div>;
}

export function Cell({ children }: { children: React.ReactNode }) {
  return <div className="brk-cell"><div className="w-full">{children}</div></div>;
}

export const CARD = "overflow-hidden rounded-md bg-[var(--panel)] shadow-[var(--shadow)]";

/** Banner on top of the final's card, e.g. "Super Bowl" over "LX". */
export function FinalBanner({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex h-[72px] flex-col items-center justify-center bg-gradient-to-br from-[var(--primary-dark)] to-[var(--primary)] text-white">
      <span className="text-[10.5px] font-semibold uppercase tracking-[.2em] opacity-80">{label}</span>
      <span className="disp text-[30px] italic">{value}</span>
    </div>
  );
}

/** Team logo URL: one for both themes, or a version for each background. */
export type LogoSrc = string | { light: string; dark: string };

/** Follows the site's theme button (.dark on <html>), not the OS setting. Lazy, so with two versions only the visible one is downloaded. */
function Logo({ src, size, className }: { src: LogoSrc; size: number; className: string }) {
  const img = (url: string, theme: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- small remote SVG; the image optimizer doesn't take SVGs
    <img src={url} alt="" width={size} height={size} loading="lazy" className={`flex-none object-contain ${className} ${theme}`} />
  );
  if (typeof src === "string") return img(src, "");
  return (
    <>
      {img(src.light, "in-[.dark]:hidden")}
      {img(src.dark, "hidden in-[.dark]:block")}
    </>
  );
}

export function TeamRow({ abbr, title, color, logo, seed, seedLabel, right }: {
  abbr: string;
  title: string;
  color: string;
  logo: LogoSrc | null;
  seed: number | null;
  /** Spoken form of a seed, e.g. "Seed 3". */
  seedLabel: (seed: number) => string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex h-10 items-center gap-2 pr-3" title={title}>
      <span className="h-7 w-[3px] flex-none rounded-r-sm" style={{ background: color }} />
      <span className="w-4 flex-none text-center text-[12px] font-medium tabular-nums text-[var(--ink3)]">
        {seed !== null && (
          <>
            <span aria-hidden="true">{seed}</span>
            <span className="sr-only">{seedLabel(seed)}</span>
          </>
        )}
      </span>
      {logo ? (
        <Logo src={logo} size={26} className="size-[26px]" />
      ) : (
        <span className="size-[26px] flex-none" />
      )}
      <span className="disp min-w-0 flex-1 text-[22px] italic">{abbr}</span>
      {right}
    </div>
  );
}

/** Points or series wins at the end of a team row; the loser's is dimmed. */
export function Score({ value, result, winnerLabel }: { value: number; result: "won" | "lost" | null; winnerLabel: string }) {
  return (
    <span className={`disp flex items-center gap-1 text-[22px] italic tabular-nums ${result === "lost" ? "text-[var(--ink3)]" : ""}`}>
      {result === "won" && <span aria-hidden="true" className="text-[11px] not-italic">▶</span>}
      {result === "won" && <span className="sr-only">{winnerLabel}:</span>}
      {value}
    </span>
  );
}

export function EmptyRow({ label }: { label: string }) {
  return (
    <div className="flex h-10 items-center px-4 text-[12px] font-semibold uppercase tracking-[.1em] text-[var(--ink3)] first-of-type:mt-1 last-of-type:mb-1">
      {label}
    </div>
  );
}

/** Card footer in two halves, like "FINAL | Jan 13". */
export function Footer({ left, right, highlight = false }: { left: React.ReactNode; right: React.ReactNode; highlight?: boolean }) {
  return (
    <div className="grid h-8 grid-cols-2 items-center border-t border-[var(--line)] text-[11.5px]">
      <span className="flex justify-center">{left}</span>
      <span
        className={`truncate border-l border-[var(--line)] text-center tabular-nums ${highlight ? "font-bold text-[var(--accent-ink)]" : "font-medium text-[var(--ink2)]"}`}
      >
        {right}
      </span>
    </div>
  );
}

/** The champion, hung below the final's card (its parent must be `relative`). */
export function Champion({ label, name, logo, note }: { label: string; name: string; logo: LogoSrc | null; note: string | null }) {
  return (
    <div className="absolute inset-x-0 top-full mt-6 flex flex-col items-center gap-1.5 text-center">
      <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.14em] text-[var(--hl-ink)]">
        <TrophyIcon />
        {label}
      </span>
      {logo && <Logo src={logo} size={44} className="size-11" />}
      <span className="disp text-[22px] italic leading-tight">{name}</span>
      {note && <span className="text-[12px] text-[var(--ink3)]">{note}</span>}
    </div>
  );
}

export const TrophyIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />
  </svg>
);
