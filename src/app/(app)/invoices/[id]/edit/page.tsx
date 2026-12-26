import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BackLink, PageHeader } from "@/components/crm-ui";
import { InvoiceForm } from "@/components/invoice/invoice-form";
import { getBranding } from "@/lib/branding";
import { getDict } from "@/lib/i18n";
import { invoiceRef } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import type { Invoice } from "@/lib/types";

export const metadata: Metadata = { title: "ইনভয়েস এডিট" };

/** Fix an invoice's lines, amounts, dates or client details. */
export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, lang } = await getDict();
  const supabase = await createClient();
  // RLS: only the owner gets a row back.
  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, owner_id, doc, number, title, client_name, client_email, items, currency, discount, vat_percent, paid_amount, notes, status, issue_date, due_date, payment_info")
    .eq("id", id)
    .maybeSingle<Invoice>();
  if (!invoice) notFound();
  if (invoice.status === "paid") redirect(`/invoices/${id}`);
  const branding = await getBranding(supabase, invoice.owner_id);

  return (
    <div className="space-y-5">
      <BackLink href={`/invoices/${id}`}>{invoiceRef(invoice.number)}</BackLink>
      <PageHeader title={t.invoices.detail.editInvoice} />
      <InvoiceForm
        t={t.invoices}
        tStart={t.builder.start}
        tl={t.builder.whole}
        lang={lang}
        contracts={[]}
        clients={[]}
        defaults={{ issueDate: invoice.issue_date, dueDate: invoice.due_date, paymentInfo: invoice.payment_info }}
        branding={branding}
        number={invoice.number}
        edit={invoice}
      />
    </div>
  );
}
