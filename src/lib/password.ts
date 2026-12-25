import type { User } from "@supabase/supabase-js";

/** Someone who signed up with Google has no password until they set one. */
export function hasPassword(user: User): boolean {
  return user.user_metadata?.has_password === true || Boolean(user.identities?.some((i) => i.provider === "email"));
}

/** For new passwords; older, shorter ones still work for logging in. */
export const MIN_PASSWORD = 8;
