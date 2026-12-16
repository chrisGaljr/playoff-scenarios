"use client";

import { useActionState } from "react";
import { requestPasswordReset, type FormState } from "@/actions/auth";
import { Field, FormNotice } from "@/components/auth-card";
import { LocaleField, useDictionary } from "@/i18n/client";

export default function ResetForm() {
  const t = useDictionary().auth;
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, {});

  if (state.message) return <FormNotice message={state.message} />;

  return (
    <form action={action} className="flex flex-col gap-4">
      <LocaleField />
      <FormNotice error={state.error} />
      <Field label={t.email} hint={t.forgot.hint}>
        <input className="input" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      </Field>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? t.forgot.pending : t.forgot.submit}
      </button>
    </form>
  );
}
