"use client";

import { useActionState } from "react";
import { updatePassword, type FormState } from "@/actions/auth";
import { Field, FormNotice } from "@/components/auth-card";
import { LocaleField, useDictionary } from "@/i18n/client";

export default function PasswordForm() {
  const t = useDictionary();
  const [state, action, pending] = useActionState<FormState, FormData>(updatePassword, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <LocaleField />
      <FormNotice error={state.error} />
      <Field label={t.auth.newPassword.label} hint={t.auth.newPassword.hint}>
        <input className="input" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? t.common.saving : t.auth.newPassword.submit}
      </button>
    </form>
  );
}
