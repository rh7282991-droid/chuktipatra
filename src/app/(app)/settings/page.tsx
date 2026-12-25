import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiKeysPanel, type ConnectedApp } from "@/components/api-keys-panel";
import { PageHeader } from "@/components/crm-ui";
import { GoogleMark } from "@/components/google-button";
import { AccountPanel } from "@/components/settings/account-panel";
import { BusinessForm } from "@/components/settings/business-form";
import { SettingsTabs } from "@/components/settings/tabs";
import type { ApiKeyRow } from "@/lib/api-keys";
import { getBranding } from "@/lib/branding";
import { formatDate } from "@/lib/format";
import { googleEnabled } from "@/lib/google";
import { getDict } from "@/lib/i18n";
import { todayISO } from "@/lib/invoices";
import { hasPassword } from "@/lib/password";
import { createClient } from "@/lib/supabase/server";

const TABS = ["business", "account", "claude"] as const;

/** The address this page is open on, so the MCP link is right on any domain. */
async function currentOrigin(): Promise<string> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000").split(",")[0].trim();
  const local = host.startsWith("localhost") || host.startsWith("127.");
  const proto = (h.get("x-forwarded-proto") ?? (local ? "http" : "https")).split(",")[0].trim();
  return `${proto}://${host}`;
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; google?: string }> }) {
  const { t } = await getDict();
  const sp = await searchParams;
  const supabase = await createClient();
  // The full user record (not just the token): it lists the ways this account can log in.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [branding, keysRes, appsRes, picRes, googleAvailable, origin] = await Promise.all([
    getBranding(supabase, user.id, user.email ?? ""),
    supabase.from("api_keys").select("id, name, prefix, created_at, last_used_at").order("created_at", { ascending: false }),
    supabase.from("oauth_tokens").select("id, client_name, created_at, last_used_at").order("created_at", { ascending: false }),
    supabase.from("profiles").select("avatar").eq("id", user.id).maybeSingle<{ avatar: string | null }>(),
    googleEnabled(),
    currentOrigin(),
  ]);
  // An empty form here could overwrite real details on save, so stop instead.
  if (picRes.error) throw new Error(picRes.error.message);

  const identities = user.identities ?? [];
  const google = identities.find((i) => i.provider === "google");
  const s = t.crm.settings;

  return (
    <div className="space-y-6">
      <PageHeader title={s.title} subtitle={s.subtitle} />
      <SettingsTabs
        label={s.title}
        initial={TABS.find((x) => x === sp.tab) ?? "business"}
        tabs={[
          { key: "business", label: s.tabs.business, panel: <BusinessForm initial={branding} today={formatDate(todayISO())} t={s} /> },
          {
            key: "account",
            label: s.tabs.account,
            panel: (
              <AccountPanel
                name={branding.full_name}
                avatar={picRes.data?.avatar ?? null}
                login={{
                  email: user.email ?? "",
                  hasPassword: hasPassword(user),
                  google: google ? String(google.identity_data?.email ?? user.email ?? "") : null,
                  googleAvailable,
                  canRemoveGoogle: identities.length > 1,
                }}
                googleResult={sp.google}
                googleMark={<GoogleMark />}
                t={s}
                ta={t.auth}
              />
            ),
          },
          {
            key: "claude",
            label: s.tabs.claude,
            panel: (
              <ApiKeysPanel
                keys={(keysRes.data ?? []) as ApiKeyRow[]}
                apps={(appsRes.data ?? []) as ConnectedApp[]}
                mcpUrl={`${origin}/api/mcp`}
                t={t.mcp}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
