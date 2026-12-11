import { ApiKeysPanel, type ConnectedApp } from "@/components/api-keys-panel";
import { PageHeader } from "@/components/crm-ui";
import { SettingsForm } from "@/components/settings-form";
import type { ApiKeyRow } from "@/lib/api-keys";
import { getBranding } from "@/lib/branding";
import { getDict } from "@/lib/i18n";
import { siteUrl } from "@/lib/signing";
import { createClient, getUser } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const { t } = await getDict();
  const [supabase, user] = await Promise.all([createClient(), getUser()]);
  const [branding, { data: keys }, { data: apps }] = await Promise.all([
    getBranding(supabase, user!.id, user!.email ?? ""),
    supabase.from("api_keys").select("id, name, prefix, created_at, last_used_at").order("created_at", { ascending: false }),
    // Apps connected with the "Connect" (OAuth) flow. Empty until migration 0011 is run.
    supabase.from("oauth_tokens").select("id, client_name, created_at, last_used_at").order("created_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t.crm.settings.title} subtitle={t.crm.settings.subtitle} />
      <SettingsForm initial={branding} t={t.crm.settings} />
      <ApiKeysPanel keys={(keys ?? []) as ApiKeyRow[]} apps={(apps ?? []) as ConnectedApp[]} mcpUrl={`${siteUrl()}/api/mcp`} t={t.mcp} />
    </div>
  );
}
