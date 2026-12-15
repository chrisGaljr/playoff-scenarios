"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signIn, type FormState } from "@/app/auth/actions";
import { Field, FormNotice } from "@/components/auth-card";

export default function LoginForm() {
  const params = useSearchParams();
  const linkFailed = params.get("error") === "link";
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {
    error: linkFailed ? "That link has expired or was already used. Log in, or request a new one." : undefined,
  });

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={params.get("next") ?? "/"} />
      <FormNotice error={state.error} message={state.message} />
      <Field label="Email">
        <input className="input" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      </Field>
      <Field label="Password">
        <input className="input" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <div className="flex items-center justify-between gap-3">
        <Link className="link text-[13.5px]" href="/forgot-password">Forgot password?</Link>
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Logging in…" : "Log in"}
        </button>
      </div>
    </form>
  );
}
