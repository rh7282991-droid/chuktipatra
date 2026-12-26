import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, EmptyState, PageHeader } from "@/components/crm-ui";
import { DocList, Steps, type Tone } from "@/components/doc-list";
import { IconPlus, IconSearch, IconUsers } from "@/components/icons";
import { StagePanel } from "@/components/stage-panel";
import { CLIENT_STATUSES, totalLine } from "@/lib/crm";
import { getDict } from "@/lib/i18n";
import { balance, invoiceState, received, todayISO } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import type { Client, ClientStatus, Currency } from "@/lib/types";

export const metadata: Metadata = { title: "ক্লায়েন্ট" };

type Money = { client_id: string | null; total: number; paid_amount: number; currency: Currency; status: "unpaid" | "paid"; due_date: string };

const DOT: Record<ClientStatus, string> = { lead: "bg-sky-500", active: "bg-brand-500", past: "bg-slate-400" };
const TONE: Record<ClientStatus, Tone> = { lead: "lead", active: "done", past: "closed" };

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const status = CLIENT_STATUSES.find((s) => s === sp.status) ?? null;
  const supabase = await createClient();

  const [{ data }, { data: contractRows }, { data: proposalRows }, { data: invoiceRows }, { data: activityRows }] = await Promise.all([
    supabase.from("clients").select("*").order("created_at", { ascending: false }),
    supabase.from("contracts").select("client_id"),
    supabase.from("proposals").select("client_id"),
    supabase.from("invoices").select("client_id, total, paid_amount, currency, status, due_date"),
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
  const invoices = (invoiceRows ?? []) as Money[];
  const papers = [
    { of: count(contractRows), text: ll.contracts },
    { of: count(proposalRows), text: ll.proposals },
    { of: count(invoices), text: ll.invoices },
  ];
  const lastActivity = new Map<string, string>();
  for (const a of (activityRows ?? []) as { client_id: string | null; created_at: string }[]) {
    if (a.client_id && !lastActivity.has(a.client_id)) lastActivity.set(a.client_id, a.created_at);
  }
  const shortDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });

  /** What these clients have paid and still owe. */
  const money = (clients: Client[]) => {
    const ids = new Set(clients.map((c) => c.id));
    const theirs = invoices.filter((i) => i.client_id && ids.has(i.client_id));
    const sum = (of: (i: Money) => number) => totalLine(theirs.map((i) => ({ value: of(i), currency: i.currency })));
    return {
      paid: sum(received),
      due: theirs.some((i) => balance(i) > 0) ? ll.owes.replace("{money}", sum(balance)) : undefined,
      invoiced: theirs.length > 0,
      late: theirs.some((i) => invoiceState(i, today) === "overdue"),
    };
  };

  const newButton = (
    <Link href="/clients/new" className="btn-primary">
      <IconPlus size={16} />
      {l.newClient}
    </Link>
  );

  if (all.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader title={l.title} />
        <div className="card p-0">
          <EmptyState icon={<IconUsers />} text={l.empty} action={newButton} />
        </div>
      </div>
    );
  }

  // ---- Filter ----
  const at = (s: ClientStatus | null) => (s ? all.filter((c) => c.status === s) : all);
  const needle = q.toLowerCase();
  const clients = at(status).filter((c) => !needle || [c.name, c.company, c.email, c.phone].some((v) => v.toLowerCase().includes(needle)));
  const href = (s: ClientStatus | null) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s) p.set("status", s);
    const str = p.toString();
    return str ? `/clients?${str}` : "/clients";
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={l.title}
        action={
          <>
            {/* Beside the button on wide screens, on its own line on phones. */}
            <form className="relative order-last w-full sm:order-none sm:-mr-3 sm:ml-auto sm:w-72" action="/clients">
              {status && <input type="hidden" name="status" value={status} />}
              <IconSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input name="q" type="search" defaultValue={q} placeholder={l.search} aria-label={l.search} className="input py-2 pl-9 text-sm" />
            </form>
            {newButton}
          </>
        }
      />
      <StagePanel
        label={l.status}
        cells={[null, ...CLIENT_STATUSES].map((s, i) => {
          const m = money(at(s));
          return {
            key: s ?? "all",
            href: href(s),
            label: s ? t.crm.clientStatus[s] : l.all,
            count: num(at(s).length),
            money: ll.paid.replace("{money}", m.paid),
            extra: m.due,
            dot: s ? DOT[s] : undefined,
            active: s === status,
            next: i > 1,
          };
        })}
      />
      {clients.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconUsers />} text={q || !status ? l.noMatch : ll.none[status]} />
        </div>
      ) : (
        <DocList
          rows={clients.map((c) => {
            const m = money([c]);
            const last = lastActivity.get(c.id);
            const docs = papers.filter((p) => p.of.get(c.id)).map((p) => p.text.replace("{n}", num(p.of.get(c.id)!)));
            const contact = [c.company, c.email, c.phone].filter(Boolean).join(" / ");
            const when = last ? ll.last.replace("{d}", shortDate(last)) : ll.since.replace("{d}", shortDate(c.created_at));
            return {
              id: c.id,
              href: `/clients/${c.id}`,
              title: c.name,
              client: contact ? { name: contact } : undefined,
              refNo: when,
              sheet: <Avatar name={c.name} />,
              bars: <Steps at={CLIENT_STATUSES.indexOf(c.status) + 1} tone={TONE[c.status]} />,
              tone: TONE[c.status],
              status: t.crm.clientStatus[c.status],
              note: docs.length ? docs.join(", ") : ll.noDocs,
              money: m.paid,
              date: m.due ?? (m.invoiced ? ll.allPaid : ll.noMoney),
              dateTone: m.due ? (m.late ? "late" : "wait") : undefined,
            };
          })}
        />
      )}
    </div>
  );
}
