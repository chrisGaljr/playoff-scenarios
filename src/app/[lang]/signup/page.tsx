import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth-card";
import { LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import SignupForm from "./signup-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).auth.signup.metaTitle };
}

export default async function Page() {
  const t = await getDictionary();
  return (
    <AuthCard
      eyebrow={t.auth.signup.eyebrow}
      title={t.auth.signup.title}
      footer={
        <>
          {t.auth.signup.already} <LocaleLink className="link" href="/login">{t.common.logIn}</LocaleLink>
        </>
      }
    >
      <Suspense>
        <SignupForm />
      </Suspense>
    </AuthCard>
  );
}
