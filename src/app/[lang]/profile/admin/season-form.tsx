"use client";

import { useActionState, useRef } from "react";
import type { SeasonFormState } from "@/actions/admin";
import { Field, FormNotice } from "@/components/auth-card";
import { LocaleField, useDictionary } from "@/i18n/client";
import { randomSeasonId, sports, type NewSeasonValues, type SeasonValues } from "@/lib/season-form";

const isNew = (values: SeasonValues | NewSeasonValues): values is NewSeasonValues => "id" in values;

/** Edit a season, or create one when `initial` has an id and sport to fill in. */
export default function SeasonForm({ action, initial, submitLabel }: {
  action: (state: SeasonFormState, formData: FormData) => Promise<SeasonFormState>;
  initial: SeasonValues | NewSeasonValues;
  submitLabel: string;
}) {
  const t = useDictionary();
  const f = t.admin.form;
  const [state, formAction, pending] = useActionState<SeasonFormState, FormData>(action, {});
  const idInput = useRef<HTMLInputElement>(null);
  const sportSelect = useRef<HTMLSelectElement>(null);
  // React resets the form after an action; on an error this keeps what was typed.
  const values = state.values ?? initial;

  const time = (name: "startsAt" | "endsAt" | "bracketLocksAt", required = true) => (
    <input className="input" type="datetime-local" step={1} name={name} defaultValue={values[name]} required={required} />
  );
  const amount = (name: "startingBankroll" | "minStake" | "maxStake") => (
    <input className="input" type="number" min={1} step={1} name={name} defaultValue={values[name]} required />
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <LocaleField />
      {isNew(values) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={f.sport}>
            {/* Remounted when the value changes, because a form reset ignores a select's new default. */}
            <select key={values.sport} ref={sportSelect} className="input" name="sport" defaultValue={values.sport} required>
              <option value="" disabled>{f.chooseSport}</option>
              {sports.map((s) => <option key={s} value={s}>{t.admin.sports[s]}</option>)}
            </select>
          </Field>
          <Field label={f.id} hint={f.idHint}>
            <div className="flex gap-2">
              <input
                ref={idInput}
                className="input min-w-0"
                name="id"
                defaultValue={values.id}
                maxLength={40}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title={t.admin.errors.id}
                placeholder="nba-2027"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                required
              />
              <button
                type="button"
                className="btn btn-ghost shrink-0"
                onClick={() => {
                  if (idInput.current) idInput.current.value = randomSeasonId(sportSelect.current?.value ?? "");
                }}
              >
                {f.generateId}
              </button>
            </div>
          </Field>
        </div>
      )}
      <Field label={f.label}>
        <input className="input" name="label" defaultValue={values.label} maxLength={60} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={f.startsAt}>{time("startsAt")}</Field>
        <Field label={f.endsAt} hint={f.endsAtHint}>{time("endsAt")}</Field>
        <Field label={f.minStake}>{amount("minStake")}</Field>
        <Field label={f.maxStake}>{amount("maxStake")}</Field>
        <Field label={f.startingBankroll} hint={f.startingBankrollHint}>{amount("startingBankroll")}</Field>
        <Field label={f.bracketLocksAt} hint={f.bracketLocksAtHint}>{time("bracketLocksAt", false)}</Field>
      </div>
      <FormNotice error={state.error} message={state.message} />
      <button className="btn btn-primary self-start" disabled={pending}>
        {pending ? t.common.saving : submitLabel}
      </button>
    </form>
  );
}
