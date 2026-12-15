"use client";

import { useActionState } from "react";
import { requestPasswordReset, type FormState } from "@/app/auth/actions";
import { Field, FormNotice } from "@/components/auth-card";

export default function ResetForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, {});

  if (state.message) return <FormNotice message={state.message} />;

  return (
    <form action={action} className="flex flex-col gap-4">
      <FormNotice error={state.error} />
      <Field label="Email" hint="We'll email you a link to choose a new password.">
        <input className="input" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      </Field>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
