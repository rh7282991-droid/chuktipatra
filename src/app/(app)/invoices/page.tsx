import Link from "next/link";
import { EmptyState, FilterTabs, PageHeader, StatStrip } from "@/components/crm-ui";
import { IconPlus, IconReceipt } from "@/components/icons";
import { InvoiceBadge } from "@/components/invoice/invoice-badge";
import { formatTotals } from "@/lib/crm";
import { formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { balance, daysBetween, invoiceRef, invoiceState, isPartlyPaid, summarize, todayISO, type PaymentRow } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import type { Invoice, InvoiceState } from "@/lib/types";

const FILTERS: InvoiceState[] = ["unpaid", "overdue", "paid"];

type Row = Pick<Invoice, "id" | "number" | "title" | "client_name" | "client_id" | "total" | "paid_amount" | "currency" | "issue_date" | "due_date" | "status" | "paid_at">;

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const { lang, t } = await getDict();
  const ti = t.invoices;
  const sp = await searchParams;
  const filter = FILTERS.includes(sp.state as InvoiceState) ? (sp.state as InvoiceState) : null;
  const supabase = await createClient();
  const [{ data }, { data: paymentRows }] = await Promise.all([
    supabase
      .from("invoices")
      .select("id, number, title, client_name, client_id, total, paid_amount, currency, issue_date, due_date, status, paid_at")
      .order("number", { ascending: false }),
    supabase
      .from("invoice_payments")
      .select("amount, paid_on, invoice:invoices(currency)")
      .gte("paid_on", `${todayISO().slice(0, 7)}-01`),
  ]);
  const all = (data ?? []) as Row[];
  const today = todayISO();
  const withState = all.map((r) => ({ ...r, state: invoiceState(r, today) }));
  const rows = filter ? withState.filter((r) => r.state === filter) : withState;
  const sum = summarize(all, (paymentRows ?? []) as unknown as PaymentRow[], today);
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const date = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const count = (s: InvoiceState | null) => (s ? withState.filter((r) => r.state === s).length : all.length).toLocaleString(locale);

  const stats = [
    { label: ti.outstanding, value: formatTotals(sum.outstanding), hint: `${sum.unpaidCount.toLocaleString(locale)}${ti.invoicesCount}` },
    {
      label: ti.overdueTotal,
      value: formatTotals(sum.overdue),
      hint: `${sum.overdueCount.toLocaleString(locale)}${ti.invoicesCount}`,
      tone: sum.overdueCount > 0 ? ("alert" as const) : undefined,
    },
    { label: ti.paidThisMonth, value: formatTotals(sum.paidThisMonth) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={ti.title}
        subtitle={ti.subtitle}
        action={
          <Link href="/invoices/new" className="btn-primary">
            <IconPlus size={16} />
            {ti.newInvoice}
          </Link>
        }
      />

      <StatStrip items={stats} />

      <FilterTabs
        options={[null, ...FILTERS].map((s) => ({
          key: s ?? "all",
          href: s ? `/invoices?state=${s}` : "/invoices",
          label: s ? ti.state[s] : ti.all,
          count: count(s),
          active: s === filter,
        }))}
      />

      {rows.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconReceipt />} text={ti.empty} />
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="border-b border-line bg-paper/60 text-left text-[11px] font-semibold tracking-[0.06em] text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">{ti.number}</th>
                  <th className="px-5 py-3">{ti.client}</th>
                  <th className="px-5 py-3 text-right">{ti.amount}</th>
                  <th className="px-5 py-3">{ti.due}</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="group hover:bg-paper/60">
                    <td className="px-5 py-3.5">
                      <Link href={`/invoices/${r.id}`} className="font-mono font-semibold text-brand-800 group-hover:underline">
                        {invoiceRef(r.number)}
                      </Link>
                      <p className="max-w-56 truncate text-xs text-slate-500">{r.title}</p>
                    </td>
                    <td className="px-5 py-3.5 font-medium">{r.client_name}</td>
                    <td className="px-5 py-3.5 text-right font-semibold whitespace-nowrap tabular-nums">
                      {formatMoney(r.total, r.currency)}
                      {isPartlyPaid(r) && (
                        <span className="block text-xs font-medium text-amber-700">
                          {ti.detail.left} {formatMoney(balance(r), r.currency)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {r.state === "paid" && r.paid_at ? (
                        <span className="text-slate-500">
                          {ti.paidOn} {date(r.paid_at)}
                        </span>
                      ) : (
                        <>
                          {date(r.due_date)}
                          {r.state === "overdue" && (
                            <span className="block text-xs font-semibold text-seal-600">
                              {daysBetween(r.due_date, today).toLocaleString(locale)} {ti.daysLate}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <InvoiceBadge state={r.state} label={ti.state[r.state]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
