import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth-card";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import PasswordForm from "./password-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).auth.newPassword.title };
}

export default async function Page() {
  const t = (await getDictionary()).auth.newPassword;
  return (
    <AuthCard eyebrow={t.eyebrow} title={t.title}>
      <Suspense>
        <SignedInForm />
      </Suspense>
    </AuthCard>
  );
}

async function SignedInForm() {
  // The reset link signs the user in, so this page needs a session.
  await requireUser("/account/password");
  return <PasswordForm />;
}
