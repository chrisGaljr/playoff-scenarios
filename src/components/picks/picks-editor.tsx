"use client";

import { useState, useTransition } from "react";
import { savePicks } from "@/actions/picks";
import { useDictionary, useLocale } from "@/i18n/client";
import { pickNumber, pickWinner, progress, samePicks, type Field, type Picks } from "@/lib/picks/picks";
import PicksBoard from "./picks-board";
import { useLeaveWarning } from "./use-leave-warning";

/** The bracket while picks are open. Changes stay on screen until Save. */
export default function PicksEditor({ field, seasonId, initial }: { field: Field; seasonId: string; initial: Picks }) {
  const t = useDictionary();
  const locale = useLocale();
  const [picks, setPicks] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const dirty = !samePicks(picks, saved);
  const { done, total, complete } = progress(field.sport, picks);
  useLeaveWarning(dirty, t.picks.leaveConfirm);

  const change = (update: (current: Picks) => Picks) => {
    setPicks(update);
    setNotice(null);
  };

  const save = () =>
    startSaving(async () => {
      let result;
      try {
        result = await savePicks(locale, seasonId, picks);
      } catch {
        result = { ok: false as const, error: t.picks.errors.failed }; // e.g. offline
      }
      if (result.ok) setSaved(picks);
      setNotice(result.ok ? { error: false, text: t.picks.saved } : { error: true, text: result.error });
    });

  return (
    <div className="flex flex-col gap-6">
      <PicksBoard
        field={field}
        picks={picks}
        championLabel={t.picks.champion}
        handlers={{
          onWinner: (slot, team) => change((p) => pickWinner(field, p, slot, team)),
          onNumber: (slot, number) => change((p) => pickNumber(p, slot, number)),
        }}
      />

      <div className="card sticky bottom-3 z-20 flex flex-wrap items-center gap-x-4 gap-y-3 p-4 lg:mt-24">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 max-sm:basis-full">
          <span className="text-[14px] font-semibold tabular-nums">{t.picks.progress(done, total)}</span>
          <span role="status" className={`text-[12.5px] ${notice?.error ? "text-[var(--down-ink)]" : notice ? "text-[var(--up-ink)]" : "text-[var(--ink2)]"}`}>
            {notice?.text ?? (dirty ? t.picks.unsaved : complete ? "" : t.picks.unfinishedWarning)}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-ghost !min-h-11 max-sm:flex-1"
          disabled={saving || Object.keys(picks).length === 0}
          onClick={() => {
            if (window.confirm(t.picks.clearConfirm)) change(() => ({}));
          }}
        >
          {t.picks.clear}
        </button>
        <button type="button" className="btn btn-primary max-sm:flex-1" disabled={saving || !dirty} onClick={save}>
          {saving ? t.common.saving : t.common.save}
        </button>
      </div>
    </div>
  );
}
