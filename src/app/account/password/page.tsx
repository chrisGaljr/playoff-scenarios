import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth-card";
import { requireUser } from "@/lib/auth";
import PasswordForm from "./password-form";

export const metadata: Metadata = { title: "New password" };

export default function Page() {
  return (
    <AuthCard eyebrow="Account" title="New password">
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
