function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name}. Add it to .env (see .env.example).`);
  return value;
}

// Written out in full so Next.js inlines them into the browser bundle.
export const supabaseUrl = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabasePublishableKey = required(
  "NEXT_PUBLIC_PUBLISHABLE_KEY",
  process.env.NEXT_PUBLIC_PUBLISHABLE_KEY,
);
