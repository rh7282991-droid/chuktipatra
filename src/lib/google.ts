import { supabaseAnonKey, supabaseUrl } from "@/lib/env";

let known: { on: boolean; until: number } | null = null;

/**
 * Is "Sign in with Google" switched on in Supabase (Authentication → Sign In / Providers)?
 * Read from the project's public auth settings, so the button appears by itself
 * once Google is set up, and never leads to an error page before that.
 */
export async function googleEnabled(): Promise<boolean> {
  // Kept in memory for five minutes: needs no cache storage from the host.
  if (known && known.until > Date.now()) return known.on;
  try {
    const res = await fetch(`${supabaseUrl()}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey() },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return known?.on ?? false;
    const body = (await res.json()) as { external?: { google?: boolean } };
    known = { on: body.external?.google === true, until: Date.now() + 300_000 };
    return known.on;
  } catch {
    return known?.on ?? false;
  }
}

/** Remembers, across the trip to Google, where to come back to. Read once by /auth/confirm. */
export const GOOGLE_FLOW_COOKIE = "google_flow";
/** Cookie value for "add Google to my account", as opposed to a path to open after logging in. */
export const GOOGLE_LINKING = "link";
