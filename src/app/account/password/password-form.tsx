"use client";

import { useActionState } from "react";
import { updatePassword, type FormState } from "@/app/auth/actions";
import { Field, FormNotice } from "@/components/auth-card";

export default function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePassword, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <FormNotice error={state.error} />
      <Field label="New password" hint="At least 8 characters.">
        <input className="input" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
