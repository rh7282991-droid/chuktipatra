import Link from "next/link";
import { Avatar, ClientStatusBadge, EmptyState, FilterTabs, PageHeader, StatStrip } from "@/components/crm-ui";
import { IconArrowRight, IconCheck, IconMail, IconPhone, IconPlus, IconSearch, IconUsers, IconWallet, IconTrend } from "@/components/icons";
import { CLIENT_STATUSES, formatTotals, sumByCurrency } from "@/lib/crm";
import { getDict } from "@/lib/i18n";
import { invoiceState, todayISO } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import type { Client, ClientStatus, Currency } from "@/lib/types";

type Money = { client_id: string | null; total: number; currency: Currency; status: "unpaid" | "paid"; due_date: string; paid_at: string | null };
const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const status = (CLIENT_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as ClientStatus) : null;
  const supabase = await createClient();

  const [{ data }, { data: contractRows }, { data: proposalRows }, { data: invoiceRows }, { data: activityRows }] = await Promise.all([
    supabase.from("clients").select("*").order("created_at", { ascending: false }),
    supabase.from("contracts").select("client_id"),
    supabase.from("proposals").select("client_id"),
    supabase.from("invoices").select("client_id, total, currency, status, due_date, paid_at"),
    supabase.from("activities").select("client_id, created_at").order("created_at", { ascending: false }).limit(1000),
  ]);
  const all = (data ?? []) as Client[];
  const l = t.crm.clients;
  const ll = l.list;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const num = (n: number) => n.toLocaleString(locale);
  const today = todayISO();

  // ---- Per-client numbers ----
  const count = (rows: { client_id: string | null }[] | null) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (r.client_id) m.set(r.client_id, (m.get(r.client_id) ?? 0) + 1);
    return m;
  };
  const contracts = count(contractRows);
  const proposals = count(proposalRows);
  const invoices = (invoiceRows ?? []) as Money[];
  const invoiceCount = count(invoices);
  const money = (id: string, paid: boolean) =>
    sumByCurrency(
      invoices
        .filter((i) => i.client_id === id && (invoiceState(i, today) === "paid") === paid)
        .map((i) => ({ value: Number(i.total), currency: i.currency })),
    );
  const overdueIds = new Set(invoices.filter((i) => i.client_id && invoiceState(i, today) === "overdue").map((i) => i.client_id!));
  const lastActivity = new Map<string, string>();
  for (const a of (activityRows ?? []) as { client_id: string | null; created_at: string }[]) {
    if (a.client_id && !lastActivity.has(a.client_id)) lastActivity.set(a.client_id, a.created_at);
  }
  const shortDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });

  // ---- Summary ----
  const thisMonth = today.slice(0, 7);
  const paidAll = sumByCurrency(invoices.filter((i) => invoiceState(i, today) === "paid").map((i) => ({ value: Number(i.total), currency: i.currency })));
  const dueAll = sumByCurrency(invoices.filter((i) => invoiceState(i, today) !== "paid").map((i) => ({ value: Number(i.total), currency: i.currency })));
  const stats = [
    {
      label: ll.total,
      value: num(all.length),
      hint: fill(ll.newThisMonth, { n: num(all.filter((c) => c.created_at.slice(0, 7) === thisMonth).length) }),
      icon: <IconUsers size={15} />,
      accent: "brand" as const,
    },
    {
      label: ll.active,
      value: num(all.filter((c) => c.status === "active").length),
      href: "/clients?status=active",
      icon: <IconTrend size={15} />,
      accent: "violet" as const,
    },
    { label: ll.earned, value: formatTotals(paidAll), icon: <IconCheck size={15} strokeWidth={2.4} />, accent: "brand" as const },
    {
      label: ll.due,
      value: formatTotals(dueAll),
      href: "/invoices?state=unpaid",
      icon: <IconWallet size={15} />,
      accent: "amber" as const,
    },
  ];

  // ---- Filter ----
  const needle = q.toLowerCase();
  const clients = all.filter(
    (c) => (!status || c.status === status) && (!needle || [c.name, c.company, c.email, c.phone].some((v) => v.toLowerCase().includes(needle))),
  );
  const counts = { all: all.length, ...Object.fromEntries(CLIENT_STATUSES.map((s) => [s, all.filter((c) => c.status === s).length])) } as Record<string, number>;
  const href = (s: string | null) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s) p.set("status", s);
    const str = p.toString();
    return str ? `/clients?${str}` : "/clients";
  };
  const cols = "lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_5.5rem_1rem]";

  return (
    <div className="space-y-6">
      <PageHeader
        title={l.title}
        subtitle={l.subtitle}
        action={
          <Link href="/clients/new" className="btn-primary">
            <IconPlus size={16} />
            {l.newClient}
          </Link>
        }
      />

      {all.length > 0 && <StatStrip items={stats} />}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          options={[null, ...CLIENT_STATUSES].map((s) => ({
            key: s ?? "all",
            href: href(s),
            label: s ? t.crm.clientStatus[s] : l.all,
            count: num(counts[s ?? "all"] ?? 0),
            active: s === status,
          }))}
        />
        <form className="relative sm:w-72" action="/clients">
          {status && <input type="hidden" name="status" value={status} />}
          <IconSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder={l.search} className="input py-2 pl-9 text-sm" />
        </form>
      </div>

      {clients.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconUsers />} text={all.length === 0 ? l.empty : l.noMatch} />
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          {/* Column heads (wide screens) */}
          <div className={`hidden gap-4 border-b border-line bg-paper/60 px-5 py-2.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase lg:grid ${cols}`}>
            <span>{ll.colClient}</span>
            <span>{ll.colContact}</span>
            <span>{ll.colDocs}</span>
            <span className="text-right">{ll.colPaid}</span>
            <span className="text-right">{ll.colDue}</span>
            <span className="text-right">{ll.colLast}</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            {clients.map((c) => {
              const paid = formatTotals(money(c.id, true));
              const due = formatTotals(money(c.id, false));
              const docs = [
                [contracts.get(c.id) ?? 0, ll.contracts],
                [proposals.get(c.id) ?? 0, ll.proposals],
                [invoiceCount.get(c.id) ?? 0, ll.invoices],
              ].filter(([n]) => (n as number) > 0) as [number, string][];
              const last = lastActivity.get(c.id);
              return (
                <li key={c.id}>
                  <Link href={`/clients/${c.id}`} className={`group grid items-center gap-x-4 gap-y-3 px-5 py-4 transition-colors hover:bg-paper/70 ${cols}`}>
                    {/* Client */}
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar name={c.name} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-semibold text-ink group-hover:text-brand-700">{c.name}</span>
                          <ClientStatusBadge status={c.status} label={t.crm.clientStatus[c.status]} />
                        </span>
                        <span className="block truncate text-[13px] text-slate-500">
                          {c.company || fill(ll.since, { d: shortDate(c.created_at) })}
                        </span>
                      </span>
                    </span>

                    {/* Contact */}
                    <span className={`min-w-0 space-y-0.5 text-[13px] text-slate-600 ${!c.email && !c.phone ? "hidden lg:block" : ""}`}>
                      {c.email && (
                        <span className="flex items-center gap-1.5 truncate">
                          <IconMail size={13} className="shrink-0 text-slate-400" />
                          <span className="truncate">{c.email}</span>
                        </span>
                      )}
                      {c.phone && (
                        <span className="flex items-center gap-1.5 truncate">
                          <IconPhone size={13} className="shrink-0 text-slate-400" />
                          <span className="truncate">{c.phone}</span>
                        </span>
                      )}
                      {!c.email && !c.phone && <span className="text-slate-400">{ll.never}</span>}
                    </span>

                    {/* Documents */}
                    <span className="flex flex-wrap gap-1.5">
                      {docs.length ? (
                        docs.map(([n, label]) => (
                          <span key={label} className="rounded-md bg-paper-dark px-2 py-0.5 text-xs text-slate-600">
                            <b className="font-semibold text-ink tabular-nums">{num(n)}</b> {label}
                          </span>
                        ))
                      ) : (
                        <span className="text-[13px] text-slate-400">{ll.noDocs}</span>
                      )}
                    </span>

                    {/* Money: one line on phones, two columns on wide screens */}
                    <span className="flex gap-6 lg:contents">
                    <span className="flex items-baseline gap-2 text-sm lg:block lg:text-right">
                      <span className="text-xs text-slate-500 lg:hidden">{ll.colPaid}</span>
                      <span className={`font-semibold tabular-nums ${paid === "0" ? "text-slate-400" : "text-brand-700"}`}>{paid === "0" ? ll.never : paid}</span>
                    </span>
                    <span className="flex items-baseline gap-2 text-sm lg:block lg:text-right">
                      <span className="text-xs text-slate-500 lg:hidden">{ll.colDue}</span>
                      <span
                        className={`font-semibold tabular-nums ${due === "0" ? "text-slate-400" : overdueIds.has(c.id) ? "text-seal-700" : "text-amber-700"}`}
                      >
                        {due === "0" ? ll.never : due}
                      </span>
                    </span>
                    </span>

                    {/* Last activity */}
                    <span className="hidden text-right text-[13px] text-slate-500 lg:block">{last ? shortDate(last) : ll.never}</span>
                    <IconArrowRight size={15} className="hidden text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-700 lg:block" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
