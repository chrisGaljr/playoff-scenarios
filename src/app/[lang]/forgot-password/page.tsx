import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import ResetForm from "./reset-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).auth.forgot.title };
}

export default async function Page() {
  const t = (await getDictionary()).auth.forgot;
  return (
    <AuthCard eyebrow={t.eyebrow} title={t.title} footer={<LocaleLink className="link" href="/login">{t.back}</LocaleLink>}>
      <ResetForm />
    </AuthCard>
  );
}
