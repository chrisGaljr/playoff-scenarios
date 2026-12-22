import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { supabasePublishableKey, supabaseUrl } from "./env";

/** Supabase client for Server Components, Server Functions and Route Handlers, acting as the signed-in user. */
export async function createClient() {
  const cookieStore = await cookies();
  // supabase-js compares the session's expiry with Date.now(). With partialPrefetching,
  // cookies() can resolve during a prerender, so it doesn't keep that read out of one; io() does.
  await io();

  return createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Components can't set cookies. src/proxy.ts refreshes the session
          // on every request, so a refresh skipped here is not lost.
        }
      },
    },
  });
}
