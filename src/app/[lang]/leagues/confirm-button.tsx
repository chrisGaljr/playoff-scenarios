"use client";

import type { ReactNode } from "react";
import { LocaleField } from "@/i18n/client";

/** A form submit button that asks first. The form still works if JavaScript hasn't loaded yet. */
export default function ConfirmButton({ action, question, className, children }: {
  action: (formData: FormData) => Promise<void>;
  question: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(question)) e.preventDefault();
      }}
    >
      <LocaleField />
      <button className={className}>{children}</button>
    </form>
  );
}
