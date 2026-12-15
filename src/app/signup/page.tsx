import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth-card";
import SignupForm from "./signup-form";

export const metadata: Metadata = { title: "Sign up" };

export default function Page() {
  return (
    <AuthCard
      eyebrow="Join the game"
      title="Create account"
      footer={
        <>
          Already playing? <Link className="link" href="/login">Log in</Link>
        </>
      }
    >
      <Suspense>
        <SignupForm />
      </Suspense>
    </AuthCard>
  );
}
