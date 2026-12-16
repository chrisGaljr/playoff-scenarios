"use client";

import { useActionState } from "react";
import { updateDisplayName, type ProfileState } from "@/actions/profile";
import { Field, FormNotice } from "@/components/auth-card";
import { LocaleField, useDictionary } from "@/i18n/client";

export default function NameForm({ displayName }: { displayName: string }) {
  const t = useDictionary();
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateDisplayName, {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <LocaleField />
      <Field label={t.profile.displayName} hint={t.profile.displayNameHint}>
        <div className="flex gap-2">
          <input className="input" name="displayName" defaultValue={displayName} maxLength={40} required />
          <button className="btn btn-primary shrink-0" disabled={pending}>
            {pending ? t.common.saving : t.common.save}
          </button>
        </div>
      </Field>
      <FormNotice error={state.error} message={state.message} />
    </form>
  );
}
