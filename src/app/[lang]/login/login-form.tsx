"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signIn, type FormState } from "@/actions/auth";
import { Field, FormNotice } from "@/components/auth-card";
import { LocaleField, LocaleLink, useDictionary } from "@/i18n/client";

export default function LoginForm() {
  const params = useSearchParams();
  const t = useDictionary().auth;
  const linkFailed = params.get("error") === "link";
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {
    error: linkFailed ? t.login.linkFailed : undefined,
  });

  return (
    <form action={action} className="flex flex-col gap-4">
      <LocaleField />
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      <FormNotice error={state.error} message={state.message} />
      <Field label={t.email}>
        <input className="input" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      </Field>
      <Field label={t.password}>
        <input className="input" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <div className="flex items-center justify-between gap-3">
        <LocaleLink className="link text-[13.5px]" href="/forgot-password">{t.login.forgot}</LocaleLink>
        <button className="btn btn-primary" disabled={pending}>
          {pending ? t.login.pending : t.login.submit}
        </button>
      </div>
    </form>
  );
}
