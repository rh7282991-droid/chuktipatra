import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DocBuilder } from "@/components/doc/builder";
import { getBranding } from "@/lib/branding";
import { invoiceData } from "@/lib/doc/invoice-fields";
import { getDict } from "@/lib/i18n";
import { invoiceRef } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import type { Invoice } from "@/lib/types";
import { NO_INDEX } from "@/lib/seo";

export const metadata: Metadata = { title: "ইনভয়েসের ডিজাইন", robots: NO_INDEX };

/** Full-width invoice designer (outside the sidebar layout). */
export default async function InvoiceDesignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, lang } = await getDict();
  const supabase = await createClient();
  // RLS: only the owner gets a row back.
  const { data: invoice } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle<Invoice>();
  if (!invoice) notFound();
  if (!invoice.doc) redirect(`/invoices/${id}`);

  const branding = await getBranding(supabase, invoice.owner_id);

  return (
    <DocBuilder
      id={invoice.id}
      kind="invoice"
      title={`${invoiceRef(invoice.number)} · ${invoice.title}`}
      initialDoc={invoice.doc}
      logo={branding.logo}
      names={{ left: "", right: "" }}
      data={invoiceData(invoice, branding)}
      backHref={`/invoices/${invoice.id}`}
      editHref={invoice.status === "paid" ? undefined : `/invoices/${invoice.id}/edit`}
      lang={lang}
      t={t.builder}
    />
  );
}
