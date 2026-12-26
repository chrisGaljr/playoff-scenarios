import { Suspense, type ReactNode } from "react";
import { isAdmin } from "@/lib/auth";

/** Shows its children to admins only, without holding up the rest of the page. For links; pages use requireAdmin. */
export default function AdminOnly({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: ReactNode }) {
  return (await isAdmin()) ? children : null;
}
