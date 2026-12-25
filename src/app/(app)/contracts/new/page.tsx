import { BackLink, PageHeader } from "@/components/crm-ui";
import { DesignStartForm, type PickClient } from "@/components/doc/start-form";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { getBranding } from "@/lib/branding";
import { Gated } from "@/components/plan/gated";
import { getDict } from "@/lib/i18n";
import { todayISO } from "@/lib/invoices";
import { createClient, getUser } from "@/lib/supabase/server";

export default async function NewContractPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const { t, lang } = await getDict();
  const { client } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("id, name, email").order("name");
  const clients = (data ?? []) as PickClient[];
  // The user's own saved templates (table from migration 0008; empty if it isn't there yet).
  const { data: saved } = await supabase
    .from("contract_templates")
    .select("id, name, doc, created_at")
    .eq("kind", "contract")
    .order("created_at", { ascending: false })
    .limit(50);
  const myTemplates = (saved ?? []) as SavedTemplate[];
  const user = await getUser();
  const branding = await getBranding(supabase, user?.id ?? "", user?.email ?? "");
  const s = t.builder.start;

  return (
    <div className="space-y-5">
      <BackLink href={client ? `/clients/${client}` : "/contracts"}>{client ? t.back.replace("← ", "") : t.nav.contracts}</BackLink>
      <PageHeader title={s.title} />
      <Gated need="job">
        <DesignStartForm
          t={s}
          tl={t.builder.whole}
          tf={t.form}
          clients={clients}
          initialClientId={client}
          lang={lang}
          myTemplates={myTemplates}
          branding={branding}
          today={todayISO()}
        />
      </Gated>
    </div>
  );
}
