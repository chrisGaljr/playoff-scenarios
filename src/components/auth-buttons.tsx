"use client";

import { LocaleLink, useDictionary, useLocale } from "@/i18n/client";
import { localePath } from "@/i18n/config";

/** Sign up / log in buttons that bring the visitor back to `returnTo` (an app path) afterwards. */
export default function AuthButtons({ returnTo, signUpLabel }: { returnTo: string; signUpLabel?: string }) {
  const t = useDictionary();
  const next = encodeURIComponent(localePath(useLocale(), returnTo));
  return (
    <div className="flex flex-wrap gap-2">
      <LocaleLink className="btn btn-primary" href={`/signup?next=${next}`}>{signUpLabel ?? t.common.signUp}</LocaleLink>
      <LocaleLink className="btn btn-ghost !min-h-11 !text-[16px]" href={`/login?next=${next}`}>{t.common.logIn}</LocaleLink>
    </div>
  );
}
