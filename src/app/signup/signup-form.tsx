"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signUp, type FormState } from "@/app/auth/actions";
import { Field, FormNotice } from "@/components/auth-card";

export default function SignupForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});

  if (state.message) return <FormNotice message={state.message} />;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={params.get("next") ?? "/"} />
      <FormNotice error={state.error} />
      <Field label="Display name" hint="Shown on leaderboards. You can change it later.">
        <input className="input" name="displayName" autoComplete="nickname" maxLength={40} required />
      </Field>
      <Field label="Email">
        <input className="input" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <input className="input" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}
