import type { Metadata } from "next";
import { BackLink, PageHeader } from "@/components/crm-ui";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { ProposalForm, type PickClient } from "@/components/proposal/proposal-form";
import { getBranding } from "@/lib/branding";
import { Gated } from "@/components/plan/gated";
import { getDict } from "@/lib/i18n";
import { addDays, todayISO } from "@/lib/invoices";
import { createClient, getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "নতুন প্রপোজাল" };

export default async function NewProposalPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const supabase = await createClient();
  const user = await getUser();
  const [clientsRes, savedRes, contractTplRes, branding] = await Promise.all([
    supabase.from("clients").select("id, name, email").order("name"),
    supabase.from("contract_templates").select("id, name, doc, created_at").eq("kind", "proposal").order("created_at", { ascending: false }).limit(50),
    supabase.from("contract_templates").select("id, name").eq("kind", "contract").order("created_at", { ascending: false }).limit(50),
    getBranding(supabase, user?.id ?? "", user?.email ?? ""),
  ]);

  return (
    <div className="space-y-5">
      <BackLink href="/proposals">{t.proposals.title}</BackLink>
      <PageHeader title={t.proposals.newProposal} />
      <Gated need="job">
        <ProposalForm
          t={t.proposals}
          ti={t.invoices}
          tStart={t.builder.start}
          tl={t.builder.whole}
          lang={lang}
          myTemplates={(savedRes.data ?? []) as SavedTemplate[]}
          myContractTemplates={(contractTplRes.data ?? []) as { id: string; name: string }[]}
          clients={(clientsRes.data ?? []) as PickClient[]}
          initialClientId={sp.client}
          defaultValidUntil={addDays(todayISO(), 14)}
          branding={branding}
          today={todayISO()}
        />
      </Gated>
    </div>
  );
}
