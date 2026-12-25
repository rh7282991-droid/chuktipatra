/**
 * Is "Sign in with Google" switched on in Supabase (Authentication → Sign In / Providers)?
 * Read from the project's public auth settings, so the button appears by itself
 * once Google is set up, and never leads to an error page before that.
 */
export async function googleEnabled(): Promise<boolean> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { external?: { google?: boolean } };
    return body.external?.google === true;
  } catch {
    return false;
  }
}

/** Remembers, across the trip to Google, where to come back to. Read once by /auth/confirm. */
export const GOOGLE_FLOW_COOKIE = "google_flow";
/** Cookie value for "add Google to my account", as opposed to a path to open after logging in. */
export const GOOGLE_LINKING = "link";
