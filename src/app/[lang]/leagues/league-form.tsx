"use client";

import { useActionState } from "react";
import type { LeagueFormState } from "@/actions/leagues";
import { Field, FormNotice } from "@/components/auth-card";
import { LocaleField, useDictionary } from "@/i18n/client";

type Action = (state: LeagueFormState, formData: FormData) => Promise<LeagueFormState>;

/** Create a league, or edit one when `initial` is given. */
export default function LeagueForm({ action, initial, submitLabel }: {
  action: Action;
  initial?: { name: string; description: string; is_public: boolean };
  submitLabel: string;
}) {
  const t = useDictionary();
  const f = t.leagues.form;
  const [state, formAction, pending] = useActionState<LeagueFormState, FormData>(action, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <LocaleField />
      <Field label={f.name}>
        <input className="input" name="name" defaultValue={initial?.name} minLength={3} maxLength={40} required />
      </Field>
      <Field label={f.description} hint={f.descriptionHint}>
        <textarea
          className="input min-h-20 py-2.5"
          name="description"
          defaultValue={initial?.description}
          maxLength={280}
          rows={3}
        />
      </Field>
      <label className="flex items-start gap-3 text-[14px]">
        <input type="checkbox" name="isPublic" defaultChecked={initial?.is_public} className="mt-1 h-4 w-4 accent-[var(--primary)]" />
        <span>
          <span className="font-semibold">{f.public}</span>
          <span className="block text-[13px] text-[var(--ink2)]">{f.publicHint}</span>
        </span>
      </label>
      <FormNotice error={state.error} message={state.message} />
      <button className="btn btn-primary self-start" disabled={pending}>
        {pending ? t.common.saving : submitLabel}
      </button>
    </form>
  );
}
