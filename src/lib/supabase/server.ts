import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { SHARD_COOKIE, shardFor, shards, type Shard } from "@/lib/shards";
import { createAdminClient } from "@/lib/supabase/admin";

/** The project this browser's account is in. */
export async function currentShard(): Promise<Shard> {
  return shardFor((await cookies()).get(SHARD_COOKIE)?.value);
}

/** Before logging in or signing up: from here on this browser uses that project. Server actions and routes only. */
export async function pickShard(shard: Shard) {
  if (shards().length < 2) return;
  (await cookies()).set(SHARD_COOKIE, String(shard.n), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 400 * 86_400,
  });
}

/** Service-role client of the signed-in user's project. */
export const myAdminDb = async () => createAdminClient(await currentShard());

/** Supabase client for Server Components, Server Actions and Route Handlers.
 *  Acts as the signed-in user, so Row Level Security applies. */
export async function createClient(shard?: Shard) {
  const cookieStore = await cookies();
  const { url, anonKey } = shard ?? (await currentShard());

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there.
          // The proxy refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}

/**
 * Returns the signed-in user ({ id, email }), or null.
 *
 * Uses getClaims(): the project signs tokens with an asymmetric key (ES256),
 * so the token is verified here against the cached public key instead of a
 * network round trip to Supabase Auth on every page. cache() makes repeated
 * calls in one request (layout + page) share a single check.
 * Server actions that write data still call auth.getUser() themselves.
 */
export const getUser = cache(async (): Promise<{ id: string; email: string | null } | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
});
