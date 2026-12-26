import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/crm-ui";
import { IncomeChart, StatusChart, type MonthPoint, type StatusRow } from "@/components/dashboard-charts";
import { IconPlus, IconReceipt, IconUsers } from "@/components/icons";
import { MoneyRoad } from "@/components/money-road";
import { sumByCurrency, totalLine } from "@/lib/crm";
import { getDict } from "@/lib/i18n";
import { balance, invoiceState, todayISO, type PaymentRow } from "@/lib/invoices";
import { proposalState } from "@/lib/proposals";
import { createClient } from "@/lib/supabase/server";
import type { Currency, DealStage, Invoice, Proposal } from "@/lib/types";

export const metadata: Metadata = { title: "ড্যাশবোর্ড" };

type InvoiceRow = Pick<Invoice, "id" | "total" | "paid_amount" | "currency" | "status" | "due_date">;
type ContractRow = { total_amount: number; currency: Currency; status: string };
type ProposalRow = Pick<Proposal, "total" | "currency" | "status" | "valid_until">;

/** Fills "{n}"-style placeholders. */
const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

/** The name to greet with. Md, Mst and the like stand before a name, they are not what people are called. */
function callName(full?: string | null) {
  const words = full?.trim().split(/\s+/).filter(Boolean) ?? [];
  const title = /^(md|mst|mohammad|mohammed|muhammad|মোঃ|মো:|মো|মোছাঃ|মোছা:|মোসাঃ|মোসা:|মোহাম্মদ|মুহাম্মদ)\.?$/i;
  return (title.test(words[0] ?? "") && words[1]) || words[0];
}

export default async function DashboardPage() {
  const { lang, t } = await getDict();
  const supabase = await createClient();
  const [contractsRes, profileRes, clientsRes, dealsRes, tasksRes, invoicesRes, proposalsRes, paymentsRes] = await Promise.all([
    supabase.from("contracts").select("total_amount, currency, status"),
    supabase.from("profiles").select("full_name, business_name").maybeSingle<{ full_name: string | null; business_name: string | null }>(),
    supabase.from("clients").select("id", { count: "exact", head: true }),
    supabase.from("deals").select("value, currency, stage"),
    supabase.from("tasks").select("id", { count: "exact", head: true }).eq("done", false),
    supabase.from("invoices").select("id, total, paid_amount, currency, status, due_date"),
    supabase.from("proposals").select("total, currency, status, valid_until"),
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
  const open = deals.filter((d) => d.stage !== "won" && d.stage !== "lost");

  // ---- Greeting, by the clock in Dhaka ----
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Dhaka" }).format(now));
  const greeting = hour < 12 ? h.morning : hour < 17 ? h.afternoon : h.evening;
  const name = callName(profileRes.data?.full_name);
  const dateLine = now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Dhaka" });

  // ---- Things waiting on someone ----
  const overdue = invoices.filter((i) => invoiceState(i, today) === "overdue");
  const unpaid = invoices.filter((i) => i.status !== "paid");
  const waitingProposals = proposals.filter((p) => proposalState(p, today) === "sent");
  const waitingContracts = contracts.filter((x) => x.status === "sent");

  const isNew = !contracts.length && !invoices.length && !proposals.length && !clientCount;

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

  // ---- The road the money takes ----
  const [year, month] = today.split("-").map(Number);
  const monthsAgo = (n: number) => new Date(Date.UTC(year, month - 1 - n, 1));
  const receivedIn = (key: string) =>
    totalLine(payments.flatMap((p) => (p.invoice && p.paid_on.slice(0, 7) === key ? [{ value: p.amount, currency: p.invoice.currency }] : [])));
  const owed = (list: InvoiceRow[]) => totalLine(list.map((i) => ({ value: balance(i), currency: i.currency })));
  const stop = ([label, count]: readonly string[], n: number) => ({ label, count: fill(count, { n: num(n) }) });
  const stops = [
    { ...stop(h.road.deals, open.length), href: "/pipeline", money: totalLine(open), dot: "bg-sky-500" },
    {
      ...stop(h.road.proposals, waitingProposals.length),
      href: "/proposals?stage=sent",
      money: totalLine(waitingProposals.map((p) => ({ value: p.total, currency: p.currency }))),
      dot: "bg-violet-500",
    },
    {
      ...stop(h.road.contracts, waitingContracts.length),
      href: "/contracts?status=sent",
      money: totalLine(waitingContracts.map((x) => ({ value: x.total_amount, currency: x.currency }))),
      dot: "bg-amber-500",
    },
    {
      ...stop(h.road.invoices, unpaid.length),
      href: "/invoices",
      money: owed(unpaid),
      late: overdue.length ? fill(h.road.late, { money: owed(overdue) }) : undefined,
      dot: "bg-seal-500",
    },
  ];

  // ---- Charts ----
  // Income per month, last 6 months, in the currency most of the money came in.
  const paidBy = sumByCurrency(payments.flatMap((p) => (p.invoice ? [{ value: Number(p.amount), currency: p.invoice.currency }] : [])));
  const currency: Currency = (paidBy.USD ?? 0) > (paidBy.BDT ?? 0) ? "USD" : "BDT";
  const mixed = Boolean(paidBy.USD && paidBy.BDT);
  const months: MonthPoint[] = Array.from({ length: 6 }, (_, k) => {
    const d = monthsAgo(5 - k);
    const key = d.toISOString().slice(0, 7);
    return {
      label: d.toLocaleDateString(locale, { month: "short", timeZone: "UTC" }),
      full: d.toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" }),
      value: payments.filter((p) => p.invoice?.currency === currency && p.paid_on.slice(0, 7) === key).reduce((sum, p) => sum + Number(p.amount), 0),
    };
  });

  const invoiceRows: StatusRow[] = (
    [
      ["unpaid", "bg-amber-500"],
      ["overdue", "bg-seal-500"],
      ["paid", "bg-brand-500"],
    ] as const
  ).map(([state, dot]) => {
    const list = invoices.filter((i) => invoiceState(i, today) === state);
    return {
      key: state,
      href: `/invoices?state=${state}`,
      label: ti.state[state],
      count: list.length,
      money: state === "paid" ? totalLine(list.map((i) => ({ value: i.total, currency: i.currency }))) : owed(list),
      dot,
    };
  });

  const tp = t.proposals;
  const proposalRows: StatusRow[] = (
    [
      ["draft", tp.state.draft, "bg-slate-400"],
      ["sent", tp.state.sent, "bg-amber-500"],
      ["accepted", tp.state.accepted, "bg-brand-500"],
      ["closed", tp.closed, "bg-slate-300"],
    ] as const
  ).map(([stage, label, dot]) => {
    const list = proposals.filter((x) => {
      const state = proposalState(x, today);
      return stage === "closed" ? state === "declined" || state === "expired" : state === stage;
    });
    return {
      key: stage,
      href: `/proposals?stage=${stage}`,
      label,
      count: list.length,
      money: totalLine(list.map((x) => ({ value: x.total, currency: x.currency }))),
      dot,
    };
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={name ? `${greeting}, ${name}` : greeting}
        subtitle={
          <>
            <span className="font-medium text-brand-700">{dateLine}</span>
            <span aria-hidden className="mx-2 text-slate-300">
              /
            </span>
            {summary}
          </>
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/clients/new" className="btn-secondary max-sm:[&>svg]:hidden">
              <IconUsers size={16} />
              {h.newClient}
            </Link>
            <Link href="/invoices/new" className="btn-secondary max-sm:[&>svg]:hidden">
              <IconReceipt size={16} />
              {h.newInvoice}
            </Link>
            <Link href="/proposals/new" className="btn-primary">
              <IconPlus size={16} />
              {h.newProposal}
            </Link>
          </div>
        }
      />

      <MoneyRoad
        label={h.road.label}
        stops={stops}
        received={{
          href: "/invoices?state=paid",
          label: h.road.received,
          money: receivedIn(today.slice(0, 7)),
          before: fill(h.road.lastMonth, { money: receivedIn(monthsAgo(1).toISOString().slice(0, 7)) }),
        }}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <IncomeChart
          title={h.chartIncome}
          hint={mixed ? `${h.onlyIn[currency]}, ${h.chartIncomeHint}` : h.chartIncomeHint}
          points={months}
          currency={currency}
          empty={h.chartIncomeEmpty}
        />
        <div className="flex flex-col gap-5">
          <StatusChart title={h.chartInvoices} rows={invoiceRows} empty={h.chartEmpty} locale={locale} />
          <StatusChart title={h.chartProposals} rows={proposalRows} empty={h.chartEmpty} locale={locale} />
        </div>
      </div>
    </div>
  );
}
