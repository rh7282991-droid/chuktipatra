import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiKeysPanel, type ConnectedApp } from "@/components/api-keys-panel";
import { initials, PageHeader } from "@/components/crm-ui";
import { GoogleMark } from "@/components/google-button";
import { IconChat, IconLink } from "@/components/icons";
import { AccountPanel } from "@/components/settings/account-panel";
import { BusinessForm } from "@/components/settings/business-form";
import { ConnectPanel } from "@/components/settings/connect-panel";
import { SettingsTabs } from "@/components/settings/tabs";
import type { ApiKeyRow } from "@/lib/api-keys";
import { getBranding } from "@/lib/branding";
import { connectText } from "@/lib/connect-text";
import { getConnections, SETUP_SQL } from "@/lib/connections";
import { myAccess } from "@/lib/plan";
import { formatDate } from "@/lib/format";
import { googleEnabled } from "@/lib/google";
import { getDict } from "@/lib/i18n";
import { todayISO } from "@/lib/invoices";
import { hasPassword } from "@/lib/password";
import { publicOrigin } from "@/lib/platform";
import { createClient, currentShard, myAdminDb } from "@/lib/supabase/server";

const TABS = ["business", "account", "claude", "connect"] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; google?: string }> }) {
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const supabase = await createClient();
  // The full user record (not just the token): it lists the ways this account can log in.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [branding, keysRes, appsRes, picRes, googleAvailable, h, connections, access] = await Promise.all([
    getBranding(supabase, user.id, user.email ?? ""),
    supabase.from("api_keys").select("id, name, prefix, created_at, last_used_at").order("created_at", { ascending: false }),
    supabase.from("oauth_tokens").select("id, client_name, created_at, last_used_at").order("created_at", { ascending: false }),
    supabase.from("profiles").select("avatar").eq("id", user.id).maybeSingle<{ avatar: string | null }>(),
    currentShard().then(googleEnabled),
    headers(),
    myAdminDb().then((db) => getConnections(db, user.id)),
    myAccess(),
  ]);
  // An empty form here could overwrite real details on save, so stop instead.
  if (picRes.error) throw new Error(picRes.error.message);

  const identities = user.identities ?? [];
  const google = identities.find((i) => i.provider === "google");
  const s = t.crm.settings;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const num = (n: number) => n.toLocaleString(locale);

  // What each part holds, said on its tab.
  const avatar = picRes.data?.avatar ?? null;
  const brand = branding.business_name.trim() || branding.full_name.trim();
  const details = [branding.logo, branding.business_name, branding.phone, branding.website, branding.address];
  const filled = details.filter((x) => x?.trim()).length;
  const keys = (keysRes.data ?? []) as ApiKeyRow[];
  const apps = (appsRes.data ?? []) as ConnectedApp[];
  const links = [apps.length && s.claudeApps.replace("{n}", num(apps.length)), keys.length && s.claudeKeys.replace("{n}", num(keys.length))].filter(Boolean);
  const picture = (src: string, fit: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- small data URL
    <img src={src} alt="" className={`size-full ${fit}`} />
  );

  return (
    <div className="space-y-5">
      <PageHeader title={s.title} />
      <SettingsTabs
        label={s.title}
        initial={TABS.find((x) => x === sp.tab) ?? "business"}
        tabs={[
          {
            key: "business",
            label: s.tabs.business,
            face: branding.logo ? picture(branding.logo, "object-contain p-2") : initials(brand),
            value: brand || s.noName,
            note: filled === details.length ? s.filledAll : s.filled.replace("{all}", num(details.length)).replace("{n}", num(filled)),
            panel: <BusinessForm initial={branding} today={formatDate(todayISO())} t={s} />,
          },
          {
            key: "account",
            label: s.tabs.account,
            face: avatar ? picture(avatar, "object-cover") : initials(branding.full_name),
            value: branding.full_name.trim() || s.noName,
            note: user.email ?? "",
            panel: (
              <AccountPanel
                name={branding.full_name}
                avatar={avatar}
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
            face: <IconChat size={20} />,
            value: links.length ? s.claudeOn : s.claudeOff,
            note: links.length ? links.join(", ") : s.claudeNote,
            panel: <ApiKeysPanel keys={keys} apps={apps} mcpUrl={`${publicOrigin(h)}/api/mcp`} locale={locale} t={t.mcp} />,
          },
          // Left out until migration 0016 has been run.
          ...(connections
            ? [
                {
                  key: "connect",
                  label: connectText.tab,
                  face: <IconLink size={20} />,
                  value: connections.length ? connectText.on : connectText.off,
                  note: connections.length ? connections.map((c) => connectText[c.kind].title).join(", ") : connectText.note,
                  panel: <ConnectPanel connections={connections} allowed={access.features.includes("connect")} setupSql={SETUP_SQL} />,
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}
