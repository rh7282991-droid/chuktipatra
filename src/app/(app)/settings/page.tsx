import { ApiKeysPanel, type ConnectedApp } from "@/components/api-keys-panel";
import { PageHeader } from "@/components/crm-ui";
import { SettingsForm } from "@/components/settings-form";
import type { ApiKeyRow } from "@/lib/api-keys";
import { getBranding } from "@/lib/branding";
import { getDict } from "@/lib/i18n";
import { headers } from "next/headers";
import { createClient, getUser } from "@/lib/supabase/server";

/** The address this page is open on, so the MCP link is right on any domain. */
async function currentOrigin(): Promise<string> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000").split(",")[0].trim();
  const local = host.startsWith("localhost") || host.startsWith("127.");
  const proto = (h.get("x-forwarded-proto") ?? (local ? "http" : "https")).split(",")[0].trim();
  return `${proto}://${host}`;
}

export default async function SettingsPage() {
  const { t } = await getDict();
  const [supabase, user] = await Promise.all([createClient(), getUser()]);
  const [branding, { data: keys }, { data: apps }, { data: pic }] = await Promise.all([
    getBranding(supabase, user!.id, user!.email ?? ""),
    supabase.from("api_keys").select("id, name, prefix, created_at, last_used_at").order("created_at", { ascending: false }),
    // Apps connected with the "Connect" (OAuth) flow. Empty until migration 0011 is run.
    supabase.from("oauth_tokens").select("id, client_name, created_at, last_used_at").order("created_at", { ascending: false }),
    // Profile picture. Empty until migration 0012 is run.
    supabase.from("profiles").select("avatar").eq("id", user!.id).maybeSingle<{ avatar: string | null }>(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t.crm.settings.title} subtitle={t.crm.settings.subtitle} />
      <SettingsForm initial={branding} initialAvatar={pic?.avatar ?? null} t={t.crm.settings} />
      <ApiKeysPanel keys={(keys ?? []) as ApiKeyRow[]} apps={(apps ?? []) as ConnectedApp[]} mcpUrl={`${await currentOrigin()}/api/mcp`} t={t.mcp} />
    </div>
  );
}
