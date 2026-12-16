import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth-card";
import { LocaleLink } from "@/i18n/client";
import { getDictionary } from "@/i18n/server";
import LoginForm from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).auth.login.title };
}

export default async function Page() {
  const t = (await getDictionary()).auth.login;
  return (
    <AuthCard
      eyebrow={t.eyebrow}
      title={t.title}
      footer={
        <>
          {t.newHere} <LocaleLink className="link" href="/signup">{t.createAccount}</LocaleLink>
        </>
      }
    >
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
