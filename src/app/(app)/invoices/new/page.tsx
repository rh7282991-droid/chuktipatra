import Link from "next/link";
import { PageHeader } from "@/components/crm-ui";
import { IconArrowLeft } from "@/components/icons";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { InvoiceForm, type PickClientRow, type PickContract } from "@/components/invoice/invoice-form";
import { getDict } from "@/lib/i18n";
import { addDays, beforeCharges, todayISO } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import type { Currency } from "@/lib/types";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ contract?: string; client?: string }>;
}) {
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const supabase = await createClient();
  const [contractsRes, invoicedRes, clientsRes, lastRes, savedRes] = await Promise.all([
    supabase
      .from("contracts")
      .select("id, project_name, client_id, client_name, client_email, currency, total_amount")
      .eq("status", "signed")
      .order("signed_at", { ascending: false }),
    supabase.from("invoices").select("contract_id, total, discount, vat_percent").not("contract_id", "is", null),
    supabase.from("clients").select("id, name, email").order("name"),
    supabase.from("invoices").select("payment_info").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase
      .from("contract_templates")
      .select("id, name, doc, created_at")
      .eq("kind", "invoice")
      .order("created_at", { ascending: false })
      .limit(50),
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
    <div className="max-w-5xl space-y-6">
      <Link href="/invoices" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
        <IconArrowLeft size={16} />
        {t.invoices.title}
      </Link>
      <PageHeader title={t.invoices.newInvoice} />
      <div>
        <InvoiceForm
          t={t.invoices}
          tStart={t.builder.start}
          lang={lang}
          myTemplates={(savedRes.data ?? []) as SavedTemplate[]}
          contracts={contracts}
          clients={(clientsRes.data ?? []) as PickClientRow[]}
          initialContractId={sp.contract}
          initialClientId={sp.client}
          defaults={{ issueDate: today, dueDate: addDays(today, 7), paymentInfo: lastRes.data?.payment_info ?? "" }}
        />
      </div>
    </div>
  );
}
