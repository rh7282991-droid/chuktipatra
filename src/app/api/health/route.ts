import { missingShardSettings } from "@/lib/shards";
import { configuredSiteUrl, supabaseAnonKey, supabaseUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

/** For uptime checks, and to see at a glance which settings a new server still needs (names only). */
export function GET() {
  const missing = [
    !supabaseUrl() && "NEXT_PUBLIC_SUPABASE_URL",
    !supabaseAnonKey() && "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    !process.env.SUPABASE_SERVICE_ROLE_KEY && "SUPABASE_SERVICE_ROLE_KEY",
    !process.env.VERCEL && !/^https:\/\/(?!localhost)/.test(configuredSiteUrl()) && "NEXT_PUBLIC_SITE_URL",
    ...missingShardSettings(),
  ].filter(Boolean);
  return Response.json({ ok: missing.length === 0, missing }, { headers: { "Cache-Control": "no-store" } });
}
