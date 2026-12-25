import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/env";

/** Service-role client. Bypasses Row Level Security.
 *  Server-only: use it just for the public signing flow (lookup by share
 *  token) and for writing signatures, always after your own checks. */
export function createAdminClient() {
  return createClient(
    supabaseUrl(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
