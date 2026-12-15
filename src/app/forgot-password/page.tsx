import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import ResetForm from "./reset-form";

export const metadata: Metadata = { title: "Reset password" };

export default function Page() {
  return (
    <AuthCard eyebrow="Account" title="Reset password" footer={<Link className="link" href="/login">Back to log in</Link>}>
      <ResetForm />
    </AuthCard>
  );
}
