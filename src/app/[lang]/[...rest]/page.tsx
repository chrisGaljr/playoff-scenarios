import { notFound } from "next/navigation";

// Unknown URLs land here so they get the translated 404 page ([lang]/not-found.tsx)
// instead of Next's default one.
export default function CatchAll() {
  notFound();
}
