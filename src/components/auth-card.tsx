import type { ReactNode } from "react";

/** Centered card used by the login, sign-up and password pages. */
export function AuthCard({ title, eyebrow, children, footer }: {
  title: string;
  eyebrow: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
      <div className="flex w-full max-w-[420px] flex-col gap-4">
        <section className="card flex flex-col gap-5 p-6 sm:p-7">
          <div className="flex flex-col gap-2">
            <span className="eyebrow">{eyebrow}</span>
            <h1 className="disp text-[32px]">{title}</h1>
          </div>
          {children}
        </section>
        {footer && <p className="text-center text-[13.5px] text-[var(--ink2)]">{footer}</p>}
      </div>
    </main>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-semibold uppercase tracking-[.08em] text-[var(--ink2)]">{label}</span>
      {children}
      {hint && <span className="text-[12px] text-[var(--ink3)]">{hint}</span>}
    </label>
  );
}

export function FormNotice({ error, message }: { error?: string; message?: string }) {
  if (!error && !message) return null;
  return (
    <p
      role={error ? "alert" : "status"}
      className={`rounded-lg px-3 py-2.5 text-[13.5px] ${
        error ? "bg-[var(--down-tint)] text-[var(--down-ink)]" : "bg-[var(--up-tint)] text-[var(--up-ink)]"
      }`}
    >
      {error ?? message}
    </p>
  );
}
