import Link from "next/link";
import { StatStrip } from "@/components/crm-ui";
import { IncomeChart, StatusChart, type MonthPoint, type StatusRow } from "@/components/dashboard-charts";
import { IconCheck, IconClock, IconPlus, IconReceipt, IconTrend, IconUsers, IconWallet } from "@/components/icons";
import { formatTotals, sumByCurrency } from "@/lib/crm";
import { getDict } from "@/lib/i18n";
import { balance, invoiceState, summarize, todayISO, type PaymentRow } from "@/lib/invoices";
import { proposalState } from "@/lib/proposals";
import { createClient } from "@/lib/supabase/server";
import type { Currency, DealStage, Invoice, Proposal } from "@/lib/types";

type InvoiceRow = Pick<Invoice, "id" | "number" | "client_name" | "total" | "paid_amount" | "currency" | "status" | "due_date">;
type ContractRow = { id: string; project_name: string; client_name: string; total_amount: number; currency: Currency; status: string };
type ProposalRow = Pick<Proposal, "id" | "title" | "client_name" | "total" | "currency" | "status" | "valid_until">;

/** Fills "{n}"-style placeholders. */
const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

export default async function DashboardPage() {
  const { lang, t } = await getDict();
  const supabase = await createClient();
  const [contractsRes, profileRes, clientsRes, dealsRes, tasksRes, invoicesRes, proposalsRes, paymentsRes] = await Promise.all([
    supabase
      .from("contracts")
      .select("id, project_name, client_name, total_amount, currency, status")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("full_name, business_name").maybeSingle<{ full_name: string | null; business_name: string | null }>(),
    supabase.from("clients").select("id", { count: "exact", head: true }),
    supabase.from("deals").select("value, currency, stage"),
    supabase.from("tasks").select("id", { count: "exact", head: true }).eq("done", false),
    supabase.from("invoices").select("id, number, client_name, total, paid_amount, currency, status, due_date"),
    supabase.from("proposals").select("id, title, client_name, total, currency, status, valid_until").order("sent_at", { ascending: false }),
    supabase.from("invoice_payments").select("amount, paid_on, invoice:invoices(currency)"),
  ]);

  const c = t.crm;
  const h = c.home;
  const ti = t.invoices;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const num = (n: number) => n.toLocaleString(locale);
  const plural = (pair: readonly string[], n: number) => fill(n === 1 ? pair[0] : pair[1], { n: num(n) });
  const today = todayISO();

  const contracts = (contractsRes.data ?? []) as ContractRow[];
  const deals = (dealsRes.data ?? []) as { value: number; currency: Currency; stage: DealStage }[];
  const openTasks = tasksRes.count ?? 0;
  const invoices = (invoicesRes.data ?? []) as InvoiceRow[];
  const payments = (paymentsRes.data ?? []) as unknown as PaymentRow[];
  const proposals = (proposalsRes.data ?? []) as ProposalRow[];
  const clientCount = clientsRes.count ?? 0;
  const pay = summarize(invoices, payments, today);
  const open = deals.filter((d) => d.stage !== "won" && d.stage !== "lost");

  // ---- Greeting, by the clock in Dhaka ----
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Dhaka" }).format(now));
  const greeting = hour < 12 ? h.morning : hour < 17 ? h.afternoon : h.evening;
  const firstName = profileRes.data?.full_name?.trim().split(/\s+/)[0];
  const dateLine = now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Dhaka" });

  // ---- Things waiting on someone ----
  const overdue = invoices.filter((i) => invoiceState(i, today) === "overdue").sort((a, b) => a.due_date.localeCompare(b.due_date));
  const waitingProposals = proposals.filter((p) => proposalState(p, today) === "sent");
  const waitingContracts = contracts.filter((x) => x.status === "sent");

  // ---- Getting started ----
  const setupDone = [
    Boolean(profileRes.data?.business_name?.trim()),
    clientCount > 0,
    proposals.some((p) => p.status !== "draft"),
    invoices.length > 0,
  ];
  const doneCount = setupDone.filter(Boolean).length;
  const isNew = doneCount <= 1 && contracts.length === 0 && invoices.length === 0;

  // One honest sentence about the day, most urgent first.
  const waitingCount = waitingProposals.length + waitingContracts.length;
  const summary = isNew
    ? h.sumNew
    : overdue.length
      ? plural(h.sumOverdue, overdue.length)
      : waitingCount
        ? plural(h.sumWaiting, waitingCount)
        : openTasks
          ? plural(h.sumTasks, openTasks)
          : h.sumQuiet;

  const stats = [
    {
      label: ti.outstanding,
      value: formatTotals(pay.outstanding),
      hint: `${num(pay.unpaidCount)}${ti.invoicesCount}`,
      href: "/invoices?state=unpaid",
      icon: <IconWallet size={15} />,
      accent: "amber" as const,
    },
    {
      label: ti.overdueTotal,
      value: formatTotals(pay.overdue),
      hint: `${num(pay.overdueCount)}${ti.invoicesCount}`,
      href: "/invoices?state=overdue",
      tone: pay.overdueCount > 0 ? ("alert" as const) : undefined,
      icon: <IconClock size={15} />,
      accent: "rose" as const,
    },
    {
      label: ti.paidThisMonth,
      value: formatTotals(pay.paidThisMonth),
      href: "/invoices?state=paid",
      icon: <IconCheck size={15} strokeWidth={2.4} />,
      accent: "brand" as const,
    },
    {
      label: c.pipelineValue,
      value: formatTotals(sumByCurrency(open)),
      hint: plural(h.deals, open.length),
      href: "/pipeline",
      icon: <IconTrend size={15} />,
      accent: "violet" as const,
    },
  ];

  // ---- Charts ----
  // Income per month, last 6 months, in the currency most of the money came in.
  const paidBy = sumByCurrency(payments.flatMap((p) => (p.invoice ? [{ value: Number(p.amount), currency: p.invoice.currency }] : [])));
  const currency: Currency = (paidBy.USD ?? 0) > (paidBy.BDT ?? 0) ? "USD" : "BDT";
  const [year, month] = today.split("-").map(Number);
  const months: MonthPoint[] = Array.from({ length: 6 }, (_, k) => {
    const d = new Date(Date.UTC(year, month - 1 - (5 - k), 1));
    const key = d.toISOString().slice(0, 7);
    return {
      label: d.toLocaleDateString(locale, { month: "short", timeZone: "UTC" }),
      full: d.toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" }),
      value: payments.filter((p) => p.invoice?.currency === currency && p.paid_on.slice(0, 7) === key).reduce((sum, p) => sum + Number(p.amount), 0),
    };
  });

  const invoiceRows: StatusRow[] = (
    [
      ["paid", "bg-brand-500"],
      ["unpaid", "bg-amber-400"],
      ["overdue", "bg-seal-500"],
    ] as const
  ).map(([state, bar]) => {
    const list = invoices.filter((i) => invoiceState(i, today) === state);
    return {
      key: state,
      label: ti.state[state],
      count: list.length,
      amount: list.length ? formatTotals(sumByCurrency(list.map((i) => ({ value: state === "paid" ? Number(i.total) : balance(i), currency: i.currency })))) : undefined,
      bar,
    };
  });

  const tp = t.proposals.state;
  const proposalRows: StatusRow[] = (
    [
      ["draft", "bg-slate-400"],
      ["sent", "bg-sky-500"],
      ["accepted", "bg-brand-500"],
      ["declined", "bg-seal-500"],
      ["expired", "bg-amber-400"],
    ] as const
  ).map(([state, bar]) => ({
    key: state,
    label: tp[state],
    count: proposals.filter((x) => proposalState(x, today) === state).length,
    bar,
  }));

  return (
    <div className="space-y-8">
      {/* Greeting */}
      <header className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5 overflow-hidden rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-white px-6 py-6 sm:px-8 sm:py-7">
        <span aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-brand-100/60 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-20 right-40 size-40 rounded-full bg-amber-100/50 blur-3xl" />
        <div className="relative min-w-0">
          <p className="text-sm font-medium text-brand-700">{dateLine}</p>
          <h1 className="display mt-1.5 text-[1.75rem] leading-tight sm:text-[2rem]">
            {greeting}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-slate-600">{summary}</p>
        </div>
        <div className="relative flex flex-wrap gap-2">
          <Link href="/clients/new" className="btn-secondary">
            <IconUsers size={16} />
            {h.newClient}
          </Link>
          <Link href="/invoices/new" className="btn-secondary">
            <IconReceipt size={16} />
            {h.newInvoice}
          </Link>
          <Link href="/proposals/new" className="btn-primary">
            <IconPlus size={16} />
            {h.newProposal}
          </Link>
        </div>
      </header>

      {/* Money */}
      <StatStrip items={stats} />

      {/* Charts */}
      <IncomeChart
        title={h.chartIncome}
        hint={h.chartIncomeHint}
        points={months}
        currency={currency}
        locale={locale}
        empty={h.chartIncomeEmpty}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <StatusChart title={h.chartInvoices} rows={invoiceRows} empty={h.chartEmpty} />
        <StatusChart title={h.chartProposals} rows={proposalRows} empty={h.chartEmpty} />
      </div>
    </div>
  );
}
