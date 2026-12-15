"use client";

import { useActionState } from "react";
import { Field, FormNotice } from "@/components/auth-card";
import { updateDisplayName, type ProfileState } from "./actions";

export default function NameForm({ displayName }: { displayName: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateDisplayName, {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label="Display name" hint="Shown on leaderboards.">
        <div className="flex gap-2">
          <input className="input" name="displayName" defaultValue={displayName} maxLength={40} required />
          <button className="btn btn-primary shrink-0" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </Field>
      <FormNotice error={state.error} message={state.message} />
    </form>
  );
}
