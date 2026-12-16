"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { useDictionary } from "@/i18n/client";
import { teams, teamsById } from "@/lib/nfl/teams";
import { colorOf } from "./team-colors";

/** Close the popover on a pointer press outside `ref`. */
function useDismiss(open: boolean, setOpen: (o: boolean) => void, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, setOpen, ref]);
}

/** Keep the highlighted option visible while moving through the list with the keyboard. */
function useScrollActive(open: boolean, activeId: string) {
  useEffect(() => {
    if (open) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [open, activeId]);
}

const Chevron = ({ open }: { open: boolean }) => (
  <svg
    className={`ml-auto flex-none text-[var(--accent-ink)] transition-transform duration-150 ${open ? "rotate-180" : ""}`}
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const Check = () => (
  <svg className="ml-auto flex-none text-[var(--accent-ink)]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12l5 5L20 6" />
  </svg>
);

// Conference → division → name, so the list reads like the standings.
const ordered = [...teams].sort(
  (a, b) => a.conference.localeCompare(b.conference) || a.division.localeCompare(b.division) || a.fullName.localeCompare(b.fullName),
);

/** Searchable team picker (combobox). Type a name, city, abbreviation or division. */
export function TeamSelect({
  value,
  onChange,
  label,
  className = "",
}: {
  value: string;
  onChange: (teamId: string) => void;
  /** Accessible name, e.g. "Team". */
  label: string;
  className?: string;
}) {
  const n = useDictionary().nfl;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const optId = (i: number) => `${id}-opt-${i}`;
  useDismiss(open, setOpen, rootRef);
  useScrollActive(open, optId(active));

  const q = query.trim().toLowerCase();
  const matches = q
    ? ordered.filter(
        (t) =>
          t.fullName.toLowerCase().includes(q) ||
          t.abbr.toLowerCase().startsWith(q) ||
          `${t.conference} ${t.division}`.toLowerCase().includes(q),
      )
    : ordered;
  const team = teamsById.get(value);

  const openList = () => {
    setQuery("");
    setActive(Math.max(0, ordered.findIndex((t) => t.id === value)));
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };
  const choose = (teamId: string) => {
    onChange(teamId);
    close(true);
  };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "PageDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 8, matches.length - 1));
    } else if (e.key === "PageUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 8, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (matches[active]) choose(matches[active].id);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        className="sel w-full"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${team?.fullName ?? n.none}`}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            openList();
          }
        }}
      >
        {team && (
          <>
            <span className="h-5 w-[3px] flex-none rounded-sm" style={{ background: colorOf(team.abbr) }} />
            <span className="disp w-9 flex-none text-base">{team.abbr}</span>
            <span className="min-w-0 truncate">{team.fullName}</span>
          </>
        )}
        <Chevron open={open} />
      </button>

      {open && (
        <div className="pop min-w-[270px]">
          <div className="search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              autoFocus
              role="combobox"
              aria-label={n.searchList(label)}
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              aria-activedescendant={matches.length ? optId(active) : undefined}
              placeholder={n.searchTeam}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKey}
            />
          </div>
          <ul id={`${id}-list`} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto">
            {matches.map((t, i) => {
              const prev = matches[i - 1];
              const group = !prev || prev.conference !== t.conference || prev.division !== t.division;
              return (
                <li key={t.id} role="presentation">
                  {group && (
                    <div className="opt-group" aria-hidden="true">
                      {t.conference} {t.division}
                    </div>
                  )}
                  <div
                    id={optId(i)}
                    role="option"
                    aria-selected={t.id === value}
                    data-active={i === active}
                    className="opt"
                    onPointerMove={() => setActive(i)}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => choose(t.id)}
                  >
                    <span className="h-5 w-[3px] flex-none rounded-sm" style={{ background: colorOf(t.abbr) }} />
                    <span className="disp w-9 flex-none text-base">{t.abbr}</span>
                    <span className="min-w-0 truncate">{t.fullName}</span>
                    {t.id === value && <Check />}
                  </div>
                </li>
              );
            })}
            {!matches.length && <li className="px-3 py-4 text-center text-[12.5px] text-[var(--ink3)]">{n.noMatch(query.trim())}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Small custom select (listbox) for short fixed lists, e.g. Make / Miss. */
export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
  className = "",
}: {
  value: T;
  options: { value: T; label: string; tone?: "up" | "down" }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  const n = useDictionary().nfl;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const optId = (i: number) => `${id}-opt-${i}`;
  useDismiss(open, setOpen, rootRef);
  useScrollActive(open, optId(active));

  const current = options.find((o) => o.value === value);
  const toneClass = (tone?: "up" | "down") => (tone === "up" ? "text-[var(--up-ink)]" : tone === "down" ? "text-[var(--down-ink)]" : "");

  const openList = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };
  const choose = (v: T) => {
    onChange(v);
    close(true);
  };

  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const last = options.length - 1;
    const keys: Record<string, () => void> = {
      ArrowDown: () => setActive((a) => Math.min(a + 1, last)),
      ArrowUp: () => setActive((a) => Math.max(a - 1, 0)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => choose(options[active].value),
      " ": () => choose(options[active].value),
      Escape: () => close(true),
    };
    if (e.key === "Tab") close(false);
    else if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        className="sel w-full"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label ?? n.none}`}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            openList();
          }
        }}
      >
        <span className={`disp text-base ${toneClass(current?.tone)}`}>{current?.label}</span>
        <Chevron open={open} />
      </button>

      {open && (
        <ul
          autoFocus
          tabIndex={-1}
          role="listbox"
          aria-label={label}
          aria-activedescendant={optId(active)}
          className="pop right-0 left-auto min-w-full outline-none"
          onKeyDown={onListKey}
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              id={optId(i)}
              role="option"
              aria-selected={o.value === value}
              data-active={i === active}
              className="opt"
              onPointerMove={() => setActive(i)}
              onClick={() => choose(o.value)}
            >
              <span className={`disp text-base ${toneClass(o.tone)}`}>{o.label}</span>
              {o.value === value && <Check />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
