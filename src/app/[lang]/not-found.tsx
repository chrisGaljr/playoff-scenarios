import { LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";

export default async function NotFound() {
  const t = await getDictionary();
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 py-16 sm:px-6">
      <span className="eyebrow">404</span>
      <h1 className="disp pagetitle text-[44px]">{t.notFound.title}</h1>
      <p className="text-[15px] text-[var(--ink2)]">{t.notFound.body}</p>
      <LocaleLink className="btn btn-primary self-start" href="/">{t.notFound.home}</LocaleLink>
    </main>
  );
}
