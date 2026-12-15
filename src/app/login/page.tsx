import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth-card";
import LoginForm from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return (
    <AuthCard
      eyebrow="Welcome back"
      title="Log in"
      footer={
        <>
          New here? <Link className="link" href="/signup">Create an account</Link>
        </>
      }
    >
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
