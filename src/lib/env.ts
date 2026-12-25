/**
 * Settings are read when the server runs, so one build (one Docker image, one
 * Worker) can be started anywhere with its own values. Next.js fixes the
 * written-out `process.env.NEXT_PUBLIC_…` form at build time; that value is
 * only the fallback here. Server only.
 */
const runtime = (name: string) => process.env[name]?.trim() || undefined;

export const supabaseUrl = () => runtime("NEXT_PUBLIC_SUPABASE_URL") ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = () => runtime("NEXT_PUBLIC_SUPABASE_ANON_KEY") ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const configuredSiteUrl = () => runtime("NEXT_PUBLIC_SITE_URL") ?? process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "";
