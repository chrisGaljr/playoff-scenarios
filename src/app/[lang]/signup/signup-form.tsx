"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signUp, type FormState } from "@/actions/auth";
import { Field, FormNotice } from "@/components/auth-card";
import { LocaleField, useDictionary } from "@/i18n/client";

export default function SignupForm() {
  const params = useSearchParams();
  const t = useDictionary().auth;
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});

  if (state.message) return <FormNotice message={state.message} />;

  return (
    <form action={action} className="flex flex-col gap-4">
      <LocaleField />
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      <FormNotice error={state.error} />
      <Field label={t.signup.displayName} hint={t.signup.displayNameHint}>
        <input className="input" name="displayName" autoComplete="nickname" maxLength={40} required />
      </Field>
      <Field label={t.email}>
        <input className="input" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      </Field>
      <Field label={t.password} hint={t.signup.passwordHint}>
        <input className="input" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? t.signup.pending : t.signup.submit}
      </button>
    </form>
  );
}
