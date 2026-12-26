import type { Metadata } from "next";
import { BackLink, PageHeader } from "@/components/crm-ui";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { InvoiceForm, type PickClientRow, type PickContract } from "@/components/invoice/invoice-form";
import { getBranding } from "@/lib/branding";
import { Gated } from "@/components/plan/gated";
import { getDict } from "@/lib/i18n";
import { addDays, beforeCharges, todayISO } from "@/lib/invoices";
import { createClient, getUser } from "@/lib/supabase/server";
import type { Currency } from "@/lib/types";

export const metadata: Metadata = { title: "নতুন ইনভয়েস" };

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ contract?: string; client?: string }> }) {
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const supabase = await createClient();
  const user = await getUser();
  const [contractsRes, invoicedRes, clientsRes, lastRes, savedRes, numberRes, branding] = await Promise.all([
    supabase
      .from("contracts")
      .select("id, project_name, client_id, client_name, client_email, currency, total_amount")
      .eq("status", "signed")
      .order("signed_at", { ascending: false }),
    supabase.from("invoices").select("contract_id, total, discount, vat_percent").not("contract_id", "is", null),
    supabase.from("clients").select("id, name, email").order("name"),
    supabase.from("invoices").select("payment_info").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("contract_templates").select("id, name, doc, created_at").eq("kind", "invoice").order("created_at", { ascending: false }).limit(50),
    supabase.from("invoices").select("number").order("number", { ascending: false }).limit(1).maybeSingle<{ number: number }>(),
    getBranding(supabase, user?.id ?? "", user?.email ?? ""),
  ]);

  const invoiced = new Map<string, number>();
  for (const r of (invoicedRes.data ?? []) as { contract_id: string; total: number; discount: number; vat_percent: number }[]) {
    invoiced.set(r.contract_id, (invoiced.get(r.contract_id) ?? 0) + beforeCharges(r));
  }
  const contracts: PickContract[] = (contractsRes.data ?? []).map((c) => ({
    ...(c as Omit<PickContract, "invoiced" | "currency"> & { currency: Currency }),
    total_amount: Number(c.total_amount),
    invoiced: invoiced.get(c.id) ?? 0,
  }));
  const today = todayISO();

  return (
    <div className="space-y-5">
      <BackLink href="/invoices">{t.invoices.title}</BackLink>
      <PageHeader title={t.invoices.newInvoice} />
      <Gated need={sp.contract ? "any" : "job"}>
        <InvoiceForm
          t={t.invoices}
          tStart={t.builder.start}
          tl={t.builder.whole}
          lang={lang}
          myTemplates={(savedRes.data ?? []) as SavedTemplate[]}
          contracts={contracts}
          clients={(clientsRes.data ?? []) as PickClientRow[]}
          initialContractId={sp.contract}
          initialClientId={sp.client}
          defaults={{ issueDate: today, dueDate: addDays(today, 7), paymentInfo: lastRes.data?.payment_info ?? "" }}
          branding={branding}
          number={(numberRes.data?.number ?? 0) + 1}
        />
      </Gated>
    </div>
  );
}
