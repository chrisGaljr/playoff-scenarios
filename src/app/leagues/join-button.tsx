"use client";

import { useActionState } from "react";
import { FormNotice } from "@/components/auth-card";
import type { LeagueFormState } from "./actions";

export default function JoinButton({ action, label = "Join league" }: {
  action: (state: LeagueFormState) => Promise<LeagueFormState>;
  label?: string;
}) {
  const [state, formAction, pending] = useActionState<LeagueFormState>(action, {});

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <button className="btn btn-primary self-start" disabled={pending}>
        {pending ? "Joining…" : label}
      </button>
      <FormNotice error={state.error} />
    </form>
  );
}
