import { DocView } from "@/components/doc/doc-view";
import { invoiceData } from "@/lib/doc/invoice-fields";
import { invoiceState } from "@/lib/invoices";
import type { Branding, Invoice } from "@/lib/types";

const STAMP = {
  unpaid: null,
  overdue: { text: "OVERDUE", color: "#cc2539" },
  paid: { text: "PAID", color: "#006a4e" },
} as const;

/** An invoice with its own design, filled in with its real details. */
export function DesignedInvoice({ invoice, branding }: { invoice: Invoice; branding: Branding }) {
  if (!invoice.doc) return null;
  const stamp = STAMP[invoiceState(invoice)];
  return (
    <div className="invoice-paper relative">
      <DocView
        doc={invoice.doc}
        names={{ left: "", right: "" }}
        data={invoiceData(invoice, branding)}
        className="overflow-x-auto rounded-2xl shadow-paper ring-1 ring-slate-200 print:overflow-visible print:rounded-none print:shadow-none print:ring-0"
      />
      {stamp && (
        <span
          aria-hidden
          style={{ color: stamp.color, borderColor: stamp.color }}
          className="pointer-events-none absolute top-6 right-6 rotate-[-10deg] rounded-lg border-[3px] bg-white/70 px-4 py-1 font-doc text-2xl font-bold tracking-[0.2em] opacity-80"
        >
          {stamp.text}
        </span>
      )}
    </div>
  );
}
