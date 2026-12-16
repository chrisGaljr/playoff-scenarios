"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/auth-card";
import { inviteCodeFrom } from "@/lib/invite";

/** Paste an invite link or just its code; both lead to the join page. */
export default function CodeEntry() {
  const router = useRouter();
  const [error, setError] = useState<string>();

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const code = inviteCodeFrom(String(new FormData(e.currentTarget).get("code") ?? ""));
        if (!code) return setError("Paste the whole invite link or its code.");
        router.push(`/join/${code}`);
      }}
    >
      <Field label="Invite link or code">
        <div className="flex gap-2">
          <input className="input" name="code" required autoComplete="off" placeholder="https://…/join/abc123" />
          <button className="btn btn-primary shrink-0">Go</button>
        </div>
      </Field>
      {error && <p role="alert" className="text-[13px] text-[var(--down-ink)]">{error}</p>}
    </form>
  );
}
