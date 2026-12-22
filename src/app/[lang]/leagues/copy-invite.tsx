"use client";

import { useState, useSyncExternalStore } from "react";
import { useDictionary, useLocale } from "@/i18n/client";
import { localePath } from "@/i18n/config";

const noSubscribe = () => () => {};

/** The full invite URL with a copy button. The origin comes from the browser, so it is right on any host. */
export default function CopyInvite({ code }: { code: string }) {
  const t = useDictionary().league;
  // The link opens in the inviter's language; the friend can switch with one click.
  const path = localePath(useLocale(), `/join/${code}`);
  // The server doesn't know the public origin, so it renders the path and the browser fills in the rest.
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const url = `${origin}${path}`;
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the field is selectable, so the user can copy it by hand.
    }
  }

  return (
    <div className="flex gap-2">
      <input
        className="input font-mono !text-[13px]"
        readOnly
        value={url}
        aria-label={t.inviteLink}
        onFocus={(e) => e.currentTarget.select()}
      />
      <button type="button" className="btn btn-primary shrink-0" onClick={copy}>
        {copied ? t.copied : t.copy}
      </button>
      <span className="sr-only" role="status">{copied ? t.copiedStatus : ""}</span>
    </div>
  );
}
