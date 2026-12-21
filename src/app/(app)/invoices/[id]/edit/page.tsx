import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/crm-ui";
import { IconArrowLeft } from "@/components/icons";
import { InvoiceForm } from "@/components/invoice/invoice-form";
import { getDict } from "@/lib/i18n";
import { invoiceRef } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import type { Invoice } from "@/lib/types";

/** Fix an invoice's lines, amounts, dates or client details. */
export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, lang } = await getDict();
  const supabase = await createClient();
  // RLS: only the owner gets a row back.
  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, number, title, client_name, client_email, items, currency, discount, vat_percent, paid_amount, notes, status, issue_date, due_date, payment_info")
    .eq("id", id)
    .maybeSingle<Invoice>();
  if (!invoice) notFound();
  if (invoice.status === "paid") redirect(`/invoices/${id}`);

  return (
    <div className="max-w-5xl space-y-6">
      <Link href={`/invoices/${id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
        <IconArrowLeft size={16} />
        {invoiceRef(invoice.number)}
      </Link>
      <PageHeader title={t.invoices.detail.editInvoice} />
      <InvoiceForm
        t={t.invoices}
        tStart={t.builder.start}
        lang={lang}
        contracts={[]}
        clients={[]}
        defaults={{ issueDate: invoice.issue_date, dueDate: invoice.due_date, paymentInfo: invoice.payment_info }}
        edit={invoice}
      />
    </div>
  );
}
