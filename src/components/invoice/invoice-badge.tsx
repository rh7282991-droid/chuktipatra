import type { InvoiceState } from "@/lib/types";

const tone: Record<InvoiceState, string> = {
  unpaid: "bg-amber-50 text-amber-800 ring-amber-200",
  overdue: "bg-seal-50 text-seal-700 ring-seal-100",
  paid: "bg-brand-50 text-brand-800 ring-brand-200",
};
const dot: Record<InvoiceState, string> = { unpaid: "bg-amber-500", overdue: "bg-seal-600", paid: "bg-brand-600" };

export function InvoiceBadge({ state, label }: { state: InvoiceState; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${tone[state]}`}
    >
      <span className={`size-1.5 rounded-full ${dot[state]}`} />
      {label}
    </span>
  );
}
