import { DocView } from "@/components/doc/doc-view";
import { InvoiceStamp } from "@/components/invoice/invoice-stamp";
import { invoiceData } from "@/lib/doc/invoice-fields";
import { invoiceState } from "@/lib/invoices";
import type { Branding, Invoice } from "@/lib/types";

/** An invoice with its own design, filled in with its real details. */
export function DesignedInvoice({ invoice, branding }: { invoice: Invoice; branding: Branding }) {
  if (!invoice.doc) return null;
  return (
    <div className="invoice-paper relative">
      <DocView
        doc={invoice.doc}
        names={{ left: "", right: "" }}
        data={invoiceData(invoice, branding)}
        className="overflow-x-auto rounded-2xl shadow-paper ring-1 ring-slate-200 print:overflow-visible print:rounded-none print:shadow-none print:ring-0"
      />
      <InvoiceStamp state={invoiceState(invoice)} />
    </div>
  );
}
