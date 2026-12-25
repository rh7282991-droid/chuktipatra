import { BrandMark, brandName } from "@/components/agreement";
import { formatDate, formatMoney } from "@/lib/format";
import { balance, invoiceRef, invoiceState, invoiceTotals, isPartlyPaid, received } from "@/lib/invoices";
import type { Branding, Invoice, InvoiceState } from "@/lib/types";

const STAMP: Record<InvoiceState, { text: string; cls: string } | null> = {
  unpaid: null,
  overdue: { text: "OVERDUE", cls: "border-seal-600 text-seal-600" },
  paid: { text: "PAID", cls: "border-brand-700 text-brand-700" },
};

/** The invoice as the client sees it (and prints it). Labels are English,
 *  like the agreement, since clients are often abroad. */
export function InvoiceView({ invoice, branding }: { invoice: Invoice; branding: Branding }) {
  const state = invoiceState(invoice);
  const stamp = STAMP[state];
  const partly = isPartlyPaid(invoice);
  const sums = invoiceTotals(invoice.items, Number(invoice.discount), Number(invoice.vat_percent));
  const money = (n: number) => formatMoney(n, invoice.currency);
  const extra: [string, string][] = [
    ...(sums.discount > 0 || sums.vat > 0 ? ([["Subtotal", money(sums.subtotal)]] as [string, string][]) : []),
    ...(sums.discount > 0 ? ([["Discount", `− ${money(sums.discount)}`]] as [string, string][]) : []),
    ...(sums.vat > 0 ? ([[`VAT (${sums.vatPercent}%)`, money(sums.vat)]] as [string, string][]) : []),
    ...(partly
      ? ([
          ["Total", money(Number(invoice.total))],
          ["Paid so far", `− ${money(received(invoice))}`],
        ] as [string, string][])
      : []),
  ];
  const contact = [branding.email, branding.phone, branding.website.replace(/^https?:\/\//, "")].filter(Boolean);

  return (
    <article className="invoice-paper relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <div className="absolute inset-x-0 top-0 h-2 bg-brand-800 print:hidden" />

      {/* Header */}
      <header className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <BrandMark branding={branding} />
          <div className="min-w-0">
            <p className="font-doc text-xl leading-tight font-bold sm:text-2xl">{brandName(branding)}</p>
            {branding.business_name.trim() && branding.full_name.trim() && (
              <p className="font-doc text-sm text-slate-600 italic">{branding.full_name}</p>
            )}
            {contact.length > 0 && <p className="mt-1 text-xs break-words text-slate-500">{contact.join("  ·  ")}</p>}
            {branding.address && <p className="text-xs text-slate-500">{branding.address}</p>}
          </div>
        </div>
        <div className="shrink-0 sm:text-right">
          <p className="font-doc text-4xl font-bold tracking-[0.12em] text-brand-800">INVOICE</p>
          <p className="mt-1 font-mono text-sm font-semibold">{invoiceRef(invoice.number)}</p>
        </div>
      </header>
      <div className="mt-6 h-[3px] rounded-full bg-brand-800" />
      <div className="mt-[3px] h-px bg-[#c9a227]/70" />

      {/* Parties and dates */}
      <div className="mt-8 grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-slate-500 uppercase">Bill to</p>
          <p className="mt-1.5 text-lg font-semibold break-words">{invoice.client_name}</p>
          {invoice.client_email && <p className="text-sm break-words text-slate-600">{invoice.client_email}</p>}
          <p className="mt-3 text-[11px] font-semibold tracking-[0.18em] text-slate-500 uppercase">For</p>
          <p className="mt-1 break-words">{invoice.title}</p>
        </div>
        <dl className="grid grid-cols-[auto_auto] content-start gap-x-6 gap-y-1.5 text-sm sm:text-right">
          <dt className="text-slate-500">Invoice date</dt>
          <dd className="font-medium">{formatDate(invoice.issue_date)}</dd>
          <dt className="text-slate-500">Due date</dt>
          <dd className={`font-semibold ${state === "overdue" ? "text-seal-600" : ""}`}>{formatDate(invoice.due_date)}</dd>
          {invoice.paid_at && (
            <>
              <dt className="text-slate-500">Paid on</dt>
              <dd className="font-semibold text-brand-700">{formatDate(invoice.paid_at)}</dd>
            </>
          )}
        </dl>
      </div>

      {/* Items */}
      <table className="mt-8 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b-2 border-brand-800 text-left text-[11px] tracking-[0.18em] text-slate-500 uppercase">
            <th className="py-2.5 pr-4 font-semibold">Description</th>
            <th className="py-2.5 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((it, i) => (
            <tr key={i} className="border-b border-slate-100 align-top">
              <td className="py-3 pr-4 break-words">{it.description}</td>
              <td className="py-3 text-right font-medium whitespace-nowrap tabular-nums">{formatMoney(it.amount, invoice.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {extra.length > 0 && (
        <dl className="mt-4 ml-auto w-full max-w-72 space-y-1.5 px-5 text-sm">
          {extra.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-6">
              <dt className="text-slate-500">{label}</dt>
              <dd className="font-medium whitespace-nowrap tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        {stamp ? (
          <span
            aria-hidden
            className={`ml-2 rotate-[-8deg] rounded-lg border-[3px] px-4 py-1 font-doc text-2xl font-bold tracking-[0.2em] opacity-80 ${stamp.cls}`}
          >
            {stamp.text}
          </span>
        ) : (
          <span />
        )}
        <div className="flex min-w-64 items-baseline justify-between gap-6 rounded-xl bg-brand-50 px-5 py-4 ring-1 ring-brand-100 print:bg-transparent">
          <span className="text-sm font-semibold tracking-wide text-brand-900 uppercase">{state === "paid" ? "Total paid" : partly ? "Balance due" : "Total due"}</span>
          <span className="font-display text-2xl font-bold text-brand-900 tabular-nums">{money(state === "paid" ? Number(invoice.total) : balance(invoice))}</span>
        </div>
      </div>

      {/* How to pay + notes */}
      {((invoice.payment_info && state !== "paid") || invoice.notes) && (
        <div className="mt-10 grid gap-6 border-t border-slate-200 pt-6 sm:grid-cols-2">
          {invoice.payment_info && state !== "paid" && (
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-slate-500 uppercase">How to pay</p>
              <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-line">{invoice.payment_info}</p>
            </div>
          )}
          {invoice.notes && (
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-slate-500 uppercase">Note</p>
              <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-line text-slate-700">{invoice.notes}</p>
            </div>
          )}
        </div>
      )}

      <p className="mt-10 text-center text-[11px] text-slate-400">Made with Chuktipatra</p>
    </article>
  );
}
