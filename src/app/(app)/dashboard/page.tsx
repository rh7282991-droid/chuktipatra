import Link from "next/link";
import { ActivityFeed, type ActivityRow } from "@/components/activity";
import { StatStrip, stageTone } from "@/components/crm-ui";
import {
  IconArrowRight,
  IconChat,
  IconCheck,
  IconCheckCircle,
  IconClock,
  IconPlus,
  IconReceipt,
  IconTrend,
  IconUsers,
  IconWallet,
} from "@/components/icons";
import { TaskItem, type TaskRow } from "@/components/tasks";
import { DEAL_STAGES, formatTotals, sumByCurrency } from "@/lib/crm";
import { formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { daysBetween, invoiceRef, invoiceState, summarize, todayISO } from "@/lib/invoices";
import { proposalState } from "@/lib/proposals";
import { createClient } from "@/lib/supabase/server";
import type { Currency, DealStage, Invoice, Proposal } from "@/lib/types";

type InvoiceRow = Pick<Invoice, "id" | "number" | "client_name" | "total" | "currency" | "status" | "due_date" | "paid_at">;
type ContractRow = { id: string; project_name: string; client_name: string; total_amount: number; currency: Currency; status: string };
type ProposalRow = Pick<Proposal, "id" | "title" | "client_name" | "total" | "currency" | "status" | "valid_until">;

/** Fills "{n}"-style placeholders. */
const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

export default async function DashboardPage() {
  const { lang, t } = await getDict();
  const supabase = await createClient();
  const [contractsRes, profileRes, clientsRes, dealsRes, tasksRes, activityRes, invoicesRes, proposalsRes] = await Promise.all([
    supabase
      .from("contracts")
      .select("id, project_name, client_name, total_amount, currency, status")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("full_name, business_name").maybeSingle<{ full_name: string | null; business_name: string | null }>(),
    supabase.from("clients").select("id", { count: "exact", head: true }),
    supabase.from("deals").select("value, currency, stage"),
    supabase
      .from("tasks")
      .select("id, title, due_date, done, client:clients(id, name)")
      .eq("done", false)
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(6),
    supabase
      .from("activities")
      .select("id, kind, body, created_at, client:clients(id, name)")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase.from("invoices").select("id, number, client_name, total, currency, status, due_date, paid_at"),
    supabase.from("proposals").select("id, title, client_name, total, currency, status, valid_until").order("sent_at", { ascending: false }),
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
  const tasks = (tasksRes.data ?? []) as unknown as TaskRow[];
  const activity = (activityRes.data ?? []) as unknown as ActivityRow[];
  const invoices = (invoicesRes.data ?? []) as InvoiceRow[];
  const proposals = (proposalsRes.data ?? []) as ProposalRow[];
  const clientCount = clientsRes.count ?? 0;
  const pay = summarize(invoices, today);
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
  const drafts = contracts.filter((x) => x.status === "draft");

  const attention = [
    ...overdue.map((i) => ({
      key: `i${i.id}`,
      href: `/invoices/${i.id}`,
      kind: h.kindOverdue,
      tone: "bg-seal-50 text-seal-700 ring-seal-100",
      title: i.client_name,
      sub: `${invoiceRef(i.number)} · ${fill(h.daysLate, { n: num(daysBetween(i.due_date, today)) })}`,
      amount: formatMoney(i.total, i.currency),
    })),
    ...waitingProposals.map((p) => ({
      key: `p${p.id}`,
      href: `/proposals/${p.id}`,
      kind: h.kindProposal,
      tone: "bg-amber-50 text-amber-800 ring-amber-200",
      title: p.title,
      sub: p.client_name,
      amount: formatMoney(Number(p.total), p.currency),
    })),
    ...waitingContracts.map((x) => ({
      key: `c${x.id}`,
      href: `/contracts/${x.id}`,
      kind: h.kindContract,
      tone: "bg-sky-50 text-sky-800 ring-sky-200",
      title: x.project_name,
      sub: x.client_name,
      amount: Number(x.total_amount) > 0 ? formatMoney(x.total_amount, x.currency) : "",
    })),
    ...drafts.slice(0, 2).map((x) => ({
      key: `d${x.id}`,
      href: `/contracts/${x.id}`,
      kind: h.kindDraft,
      tone: "bg-paper-dark text-slate-600 ring-line",
      title: x.project_name,
      sub: x.client_name,
      amount: Number(x.total_amount) > 0 ? formatMoney(x.total_amount, x.currency) : "",
    })),
  ].slice(0, 7);

  // ---- Getting started ----
  const setupDone = [
    Boolean(profileRes.data?.business_name?.trim()),
    clientCount > 0,
    proposals.some((p) => p.status !== "draft"),
    invoices.length > 0,
  ];
  const setupHrefs = ["/settings", "/clients/new", "/proposals/new", "/invoices/new"];
  const doneCount = setupDone.filter(Boolean).length;
  const showSetup = doneCount < setupDone.length;
  const isNew = doneCount <= 1 && contracts.length === 0 && invoices.length === 0;

  // One honest sentence about the day, most urgent first.
  const waitingCount = waitingProposals.length + waitingContracts.length;
  const summary = isNew
    ? h.sumNew
    : overdue.length
      ? plural(h.sumOverdue, overdue.length)
      : waitingCount
        ? plural(h.sumWaiting, waitingCount)
        : tasks.length
          ? plural(h.sumTasks, tasks.length)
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

  const stageCounts = DEAL_STAGES.map((s) => ({ stage: s, n: deals.filter((d) => d.stage === s).length }));
  const totalDeals = deals.length || 1;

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

      {/* Getting started, until all four are done */}
      {showSetup && (
        <section className="card p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
            <h2 className="text-[15px] font-semibold text-ink">{h.setupTitle}</h2>
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-500 tabular-nums">
                {fill(h.setupProgress, { done: num(doneCount), total: num(setupDone.length) })}
              </span>
              <span className="h-1.5 w-28 overflow-hidden rounded-full bg-paper-dark">
                <span className="block h-full rounded-full bg-brand-600" style={{ width: `${(doneCount / setupDone.length) * 100}%` }} />
              </span>
            </div>
          </div>
          <ol className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            {h.setup.map((s, i) => {
              const done = setupDone[i];
              return (
                <li key={s.title} className="flex gap-3 px-5 py-5 sm:px-6">
                  <span
                    className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums ${
                      done ? "bg-brand-600 text-white" : "text-slate-500 ring-1 ring-slate-300"
                    }`}
                  >
                    {done ? <IconCheck size={13} strokeWidth={2.6} /> : num(i + 1)}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold ${done ? "text-slate-400 line-through decoration-slate-300" : "text-ink"}`}>{s.title}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{s.text}</p>
                    {done ? (
                      <p className="mt-2.5 text-[13px] font-medium text-brand-700">{h.setupDone}</p>
                    ) : (
                      <Link href={setupHrefs[i]} className="mt-2.5 inline-flex items-center gap-1 text-[13px] font-semibold text-ink hover:text-brand-700">
                        {s.cta}
                        <IconArrowRight size={13} />
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Money */}
      <StatStrip items={stats} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-6">
          {/* Needs attention */}
          <section className="card p-0">
            <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
              <h2 className="flex items-center gap-2.5 text-[15px] font-semibold text-ink">
                <span className="grid size-7 place-items-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-100 ring-inset">
                  <IconClock size={15} />
                </span>
                {h.attention}
              </h2>
              {attention.length > 0 && <span className="text-sm text-slate-400 tabular-nums">{num(attention.length)}</span>}
            </div>
            {attention.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm leading-relaxed text-slate-500">{h.attentionEmpty}</p>
            ) : (
              <ul className="divide-y divide-line">
                {attention.map((a) => (
                  <li key={a.key}>
                    <Link href={a.href} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-paper sm:px-6">
                      <span className={`hidden w-36 shrink-0 sm:block`}>
                        <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${a.tone}`}>{a.kind}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{a.title}</span>
                        <span className="block truncate text-[13px] text-slate-500">
                          <span className="sm:hidden">{a.kind} · </span>
                          {a.sub}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-ink tabular-nums">{a.amount}</span>
                      <IconArrowRight size={14} className="shrink-0 text-slate-300 transition-colors group-hover:text-slate-500" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Pipeline */}
          <section className="card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2.5 text-[15px] font-semibold text-ink">
                <span className="grid size-7 place-items-center rounded-lg bg-violet-50 text-violet-700 ring-1 ring-violet-100 ring-inset">
                  <IconTrend size={15} />
                </span>
                {c.pipeline.title}
              </h2>
              <Link href="/pipeline" className="text-sm font-medium text-slate-500 hover:text-ink">
                {c.viewAll} →
              </Link>
            </div>
            <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full bg-paper-dark">
              {deals.length > 0 &&
                stageCounts
                  .filter((s) => s.n > 0)
                  .map((s) => <span key={s.stage} className={stageTone[s.stage].bar} style={{ width: `${(s.n / totalDeals) * 100}%` }} />)}
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
              {stageCounts.map((s) => (
                <li key={s.stage}>
                  <p className="flex items-center gap-1.5 text-[13px] text-slate-500">
                    <span className={`size-2 rounded-full ${stageTone[s.stage].dot}`} />
                    {c.stages[s.stage]}
                  </p>
                  <p className="mt-0.5 text-xl font-semibold text-ink tabular-nums">{num(s.n)}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2.5 text-[15px] font-semibold text-ink">
                <span className="grid size-7 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100 ring-inset">
                  <IconCheckCircle size={15} />
                </span>
                {c.upcomingTasks}
              </h2>
              <Link href="/tasks" className="text-sm font-medium text-slate-500 hover:text-ink">
                {c.viewAll} →
              </Link>
            </div>
            {tasks.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">{c.noTasks}</p>
            ) : (
              <ul className="mt-1 divide-y divide-line">
                {tasks.map((task) => (
                  <TaskItem key={task.id} task={task} today={today} locale={locale} labels={c.tasks} />
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="mb-4 flex items-center gap-2.5 text-[15px] font-semibold text-ink">
              <span className="grid size-7 place-items-center rounded-lg bg-sky-50 text-sky-700 ring-1 ring-sky-100 ring-inset">
                <IconChat size={15} />
              </span>
              {c.recentActivity}
            </h2>
            <ActivityFeed items={activity} kinds={c.kinds} locale={locale} empty={c.noActivity} showClient />
          </section>
        </div>
      </div>
    </div>
  );
}
