"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useLocale } from "@/i18n/client";
import { localePath } from "@/i18n/config";
import { Select } from "../select";

/** Season dropdown, the same picker as on the scenarios page. Keeps the old bracket up until the new one is ready. */
export default function SeasonSelect({ seasons, current, label }: {
  seasons: { value: string; label: string }[];
  current: string;
  label: string;
}) {
  const router = useRouter();
  const locale = useLocale();
  const [pending, startTransition] = useTransition();
  return (
    <Select
      className={`w-[132px] transition-opacity ${pending ? "opacity-60" : ""}`}
      label={label}
      value={current}
      options={seasons}
      onChange={(season) =>
        startTransition(() => router.push(localePath(locale, `/nfl/bracket?season=${season}`), { scroll: false }))
      }
    />
  );
}
