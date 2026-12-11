import type { Metadata } from "next";
import { IconReceipt } from "@/components/icons";
import { PrintButton } from "@/components/invoice/print-button";
import { DesignedInvoice } from "@/components/invoice/designed-invoice";
import { InvoiceView } from "@/components/invoice/invoice-view";
import { getBranding } from "@/lib/branding";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Invoice } from "@/lib/types";

// Keep the private link out of search engines.
export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };

/** The client's view of an invoice: no account needed, the link is the key. */
export default async function PublicInvoicePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = createAdminClient();
  const { data: invoice } =
    token.length >= 20
      ? await admin.from("invoices").select("*").eq("share_token", token).maybeSingle<Invoice>()
      : { data: null };

  if (!invoice) {
    return (
      <div className="page-narrow">
        <div className="card flex flex-col items-center py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-seal-50 text-seal-600">
            <IconReceipt size={26} />
          </span>
          <p className="mt-5 text-lg font-semibold">This invoice link is not valid.</p>
        </div>
      </div>
    );
  }

  // First open by someone other than the freelancer: tell the freelancer.
  if (!invoice.viewed_at) {
    const user = await getUser();
    if (user?.id !== invoice.owner_id) {
      await admin.from("invoices").update({ viewed_at: new Date().toISOString() }).eq("id", invoice.id).is("viewed_at", null);
    }
  }

  const branding = await getBranding(admin, invoice.owner_id);
  return (
    <div className={`mx-auto w-full ${invoice.doc ? "max-w-[52rem]" : "max-w-3xl"} space-y-4 px-4 py-8 sm:px-6 print:max-w-none print:p-0`}>
      <div className="no-print flex justify-end">
        <PrintButton label="Print / Save as PDF" />
      </div>
      {invoice.doc ? <DesignedInvoice invoice={invoice} branding={branding} /> : <InvoiceView invoice={invoice} branding={branding} />}
    </div>
  );
}
