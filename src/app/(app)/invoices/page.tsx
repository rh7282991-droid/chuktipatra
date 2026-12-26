import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/crm-ui";
import { DocList, PaidBar, Sheet, type Tone } from "@/components/doc-list";
import { IconPlus, IconReceipt } from "@/components/icons";
import { StagePanel } from "@/components/stage-panel";
import { formatTotals, totalLine } from "@/lib/crm";
import { shortDate, shortMoney } from "@/lib/format";
import { getDict, type Dict } from "@/lib/i18n";
import { balance, daysBetween, invoiceRef, invoiceState, isPartlyPaid, received, summarize, todayISO, type PaymentRow } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import type { Invoice, InvoiceState } from "@/lib/types";

export const metadata: Metadata = { title: "ইনভয়েস" };

const STATES: InvoiceState[] = ["unpaid", "overdue", "paid"];
const DOT: Record<InvoiceState, string> = { unpaid: "bg-amber-500", overdue: "bg-seal-500", paid: "bg-brand-500" };
const TONE: Record<InvoiceState, Tone> = { unpaid: "wait", overdue: "late", paid: "done" };

type Row = Pick<Invoice, "id" | "number" | "title" | "client_name" | "client_id" | "total" | "paid_amount" | "currency" | "issue_date" | "due_date" | "status" | "paid_at">;

/** How long is left or how late it is, with what is still owed after a part payment. */
function note(r: Row, state: InvoiceState, t: Dict, locale: string, today: string): string {
  const l = t.invoices.list;
  if (state === "paid") return l.paid;
  const days = daysBetween(today, r.due_date);
  const time = days === 0 ? l.today : (days > 0 ? l.left : l.late).replace("{n}", Math.abs(days).toLocaleString(locale));
  return isPartlyPaid(r) ? `${l.part.replace("{money}", shortMoney(balance(r), r.currency))}, ${time}` : time;
}

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const { lang, t } = await getDict();
  const ti = t.invoices;
  const sp = await searchParams;
  const filter = STATES.find((s) => s === sp.state) ?? null;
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
  const today = todayISO();
  const all = ((data ?? []) as Row[]).map((r) => ({ ...r, state: invoiceState(r, today) }));
  const at = (s: InvoiceState | null) => (s ? all.filter((r) => r.state === s) : all);
  const rows = at(filter);
  const month = formatTotals(summarize(all, (paymentRows ?? []) as unknown as PaymentRow[], today).paidThisMonth);
  const locale = lang === "bn" ? "bn-BD" : "en-GB";

  // Billed = still owed (on time and late) + received, part payments included.
  const money = (s: InvoiceState | null) =>
    totalLine(
      s === "paid"
        ? all.map((r) => ({ value: received(r), currency: r.currency }))
        : at(s).map((r) => ({ value: s ? balance(r) : r.total, currency: r.currency })),
    );

  const newButton = (
    <Link href="/invoices/new" className="btn-primary">
      <IconPlus size={16} />
      {ti.newInvoice}
    </Link>
  );

  if (all.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader title={ti.title} />
        <div className="card p-0">
          <EmptyState icon={<IconReceipt />} text={ti.empty} action={newButton} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title={ti.title} action={newButton} />
      <StagePanel
        label={t.dashboard.status}
        cells={[null, ...STATES].map((s) => ({
          key: s ?? "all",
          href: s ? `/invoices?state=${s}` : "/invoices",
          label: s ? ti.state[s] : ti.all,
          count: at(s).length.toLocaleString(locale),
          money: money(s),
          extra: s === "paid" && month !== "0" ? ti.list.thisMonth.replace("{money}", month) : undefined,
          dot: s ? DOT[s] : undefined,
          active: s === filter,
        }))}
      />
      {rows.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconReceipt />} text={filter ? ti.list.none[filter] : ti.empty} />
        </div>
      ) : (
        <DocList
          rows={rows.map((r) => {
            const tone = TONE[r.state];
            const paid = r.state === "paid";
            return {
              id: r.id,
              href: `/invoices/${r.id}`,
              title: r.title,
              client: { name: r.client_name, id: r.client_id },
              refNo: invoiceRef(r.number),
              keepRef: true,
              sheet: <Sheet kind="invoice" tone={tone} />,
              bars: <PaidBar share={paid ? 1 : received(r) / (Number(r.total) || 1)} tone={tone} />,
              tone,
              status: ti.state[r.state],
              note: note(r, r.state, t, locale, today),
              money: shortMoney(r.total, r.currency),
              date: shortDate(paid && r.paid_at ? r.paid_at : r.due_date, locale),
              dateLabel: paid ? undefined : ti.list.due,
            };
          })}
        />
      )}
    </div>
  );
}
