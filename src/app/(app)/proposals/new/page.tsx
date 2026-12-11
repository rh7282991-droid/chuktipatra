import Link from "next/link";
import { PageHeader } from "@/components/crm-ui";
import { IconArrowLeft } from "@/components/icons";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { ProposalForm, type PickClient } from "@/components/proposal/proposal-form";
import { getDict } from "@/lib/i18n";
import { addDays, todayISO } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";

export default async function NewProposalPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const supabase = await createClient();
  const [clientsRes, savedRes, contractTplRes] = await Promise.all([
    supabase.from("clients").select("id, name, email").order("name"),
    supabase
      .from("contract_templates")
      .select("id, name, doc, created_at")
      .eq("kind", "proposal")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("contract_templates").select("id, name").eq("kind", "contract").order("created_at", { ascending: false }).limit(50),
  ]);

  return (
    <div className="max-w-5xl space-y-6">
      <Link href="/proposals" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
        <IconArrowLeft size={16} />
        {t.proposals.title}
      </Link>
      <PageHeader title={t.proposals.newProposal} />
      <div>
        <ProposalForm
          t={t.proposals}
          ti={t.invoices}
          tStart={t.builder.start}
          lang={lang}
          myTemplates={(savedRes.data ?? []) as SavedTemplate[]}
          myContractTemplates={(contractTplRes.data ?? []) as { id: string; name: string }[]}
          clients={(clientsRes.data ?? []) as PickClient[]}
          initialClientId={sp.client}
          defaultValidUntil={addDays(todayISO(), 14)}
        />
      </div>
    </div>
  );
}
