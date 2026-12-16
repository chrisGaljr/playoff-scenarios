"use client";

import { useActionState } from "react";
import type { LeagueFormState } from "@/actions/leagues";
import { FormNotice } from "@/components/auth-card";
import { LocaleField, useDictionary } from "@/i18n/client";

export default function JoinButton({ action, label }: {
  action: (state: LeagueFormState, formData: FormData) => Promise<LeagueFormState>;
  label?: string;
}) {
  const t = useDictionary().league;
  const [state, formAction, pending] = useActionState<LeagueFormState, FormData>(action, {});

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <LocaleField />
      <button className="btn btn-primary self-start" disabled={pending}>
        {pending ? t.joining : (label ?? t.joinButton)}
      </button>
      <FormNotice error={state.error} />
    </form>
  );
}
