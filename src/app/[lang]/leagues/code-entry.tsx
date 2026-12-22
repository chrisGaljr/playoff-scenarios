"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/auth-card";
import { useDictionary, useLocale } from "@/i18n/client";
import { localePath } from "@/i18n/config";
import { inviteCodeFrom } from "@/lib/invite";

/** Paste an invite link or just its code; both lead to the join page. */
export default function CodeEntry() {
  const router = useRouter();
  const locale = useLocale();
  const t = useDictionary().leagues.codeEntry;
  const [error, setError] = useState<string>();

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const code = inviteCodeFrom(String(new FormData(e.currentTarget).get("code") ?? ""));
        if (!code) return setError(t.invalid);
        router.push(localePath(locale, `/join/${code}`));
      }}
    >
      <Field label={t.label}>
        <div className="flex gap-2">
          <input className="input" name="code" required autoComplete="off" placeholder="https://…/join/abc123" />
          <button className="btn btn-primary shrink-0">{t.go}</button>
        </div>
      </Field>
      {error && <p role="alert" className="text-[13px] text-[var(--down-ink)]">{error}</p>}
    </form>
  );
}
