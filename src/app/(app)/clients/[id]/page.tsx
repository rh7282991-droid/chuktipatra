import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { deleteClientRecord } from "@/app/actions/crm";
import { ActivityFeed, ActivityForm, type ActivityRow } from "@/components/activity";
import { ClientForm } from "@/components/client-form";
import { ContractTable, type ContractRow } from "@/components/contract-table";
import { Avatar, ClientStatusBadge, StageBadge, StatStrip } from "@/components/crm-ui";
import { DealForm } from "@/components/deal-form";
import { DeleteButton } from "@/components/delete-button";
import { IconArrowLeft, IconGlobe, IconMail, IconPhone, IconPlus } from "@/components/icons";
import { TaskForm, TaskItem, type TaskRow } from "@/components/tasks";
import { InvoiceBadge } from "@/components/invoice/invoice-badge";
import { ProposalBadge } from "@/components/proposal/proposal-badge";
import { formatTotals, sumByCurrency } from "@/lib/crm";
import { balance, invoiceRef, invoiceState, isPartlyPaid, received, todayISO } from "@/lib/invoices";
import { proposalState } from "@/lib/proposals";
import { formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Client, Deal, Invoice, Proposal } from "@/lib/types";

type InvoiceRow = Pick<Invoice, "id" | "number" | "title" | "total" | "paid_amount" | "currency" | "status" | "due_date">;
type ProposalRow = Pick<Proposal, "id" | "title" | "total" | "currency" | "status" | "valid_until">;

function DocList({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">{title}</h2>
      {children.length === 0 ? (
        <div className="card p-6 text-center text-sm text-slate-500">{empty}</div>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden p-0">{children}</ul>
      )}
    </section>
  );
}

function DocRow({ href, title, sub, amount, note, badge }: { href: string; title: string; sub?: string; amount: string; note?: string; badge: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5 text-sm transition hover:bg-paper/60">
        <span className="min-w-0 flex-1 basis-40">
          <span className="block truncate font-semibold text-ink">{title}</span>
          {sub && <span className="block truncate text-xs text-slate-500">{sub}</span>}
        </span>
        <span className="text-right">
          <span className="block font-semibold tabular-nums">{amount}</span>
          {note && <span className="block text-xs font-medium text-amber-700 tabular-nums">{note}</span>}
        </span>
        {badge}
      </Link>
    </li>
  );
}

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { lang, t } = await getDict();
  const supabase = await createClient();

  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle<Client>();
  if (!client) notFound();

  const [contractsRes, dealsRes, activityRes, tasksRes, invoicesRes, proposalsRes] = await Promise.all([
    supabase
      .from("contracts")
      .select("id, project_name, client_name, client_id, total_amount, currency, status, created_at, sent_at, signed_at")
      .eq("client_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("deals").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    supabase
      .from("activities")
      .select("id, kind, body, created_at")
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("tasks")
      .select("id, title, due_date, done")
      .eq("client_id", id)
      .order("done")
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("invoices")
      .select("id, number, title, total, paid_amount, currency, status, due_date")
      .eq("client_id", id)
      .order("number", { ascending: false }),
    supabase
      .from("proposals")
      .select("id, title, total, currency, status, valid_until")
      .eq("client_id", id)
      .order("created_at", { ascending: false }),
  ]);
  const invoices = (invoicesRes.data ?? []) as InvoiceRow[];
  const proposals = (proposalsRes.data ?? []) as ProposalRow[];
  const contracts = (contractsRes.data ?? []) as ContractRow[];
  const deals = (dealsRes.data ?? []) as Deal[];
  const activity = (activityRes.data ?? []) as ActivityRow[];
  const tasks = (tasksRes.data ?? []) as TaskRow[];

  const c = t.crm;
  const l = c.clients;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const today = todayISO();
  const signedValue = formatTotals(
    sumByCurrency(
      contracts.filter((x) => x.status === "signed").map((x) => ({ value: x.total_amount, currency: x.currency })),
    ),
  );
  const sumOf = (value: (i: InvoiceRow) => number) => formatTotals(sumByCurrency(invoices.map((i) => ({ value: value(i), currency: i.currency }))));
  const late = invoices.some((i) => invoiceState(i, today) === "overdue");
  const site = client.website && (client.website.startsWith("http") ? client.website : `https://${client.website}`);

  return (
    <div className="space-y-6">
      <Link href="/clients" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
        <IconArrowLeft size={16} />
        {l.title}
      </Link>

      {/* Header */}
      <div className="card flex flex-col gap-5 p-5 sm:p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={client.name} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="display truncate text-2xl sm:text-3xl">{client.name}</h1>
              <ClientStatusBadge status={client.status} label={c.clientStatus[client.status]} />
            </div>
            {client.company && <p className="text-slate-600">{client.company}</p>}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
              {client.email && (
                <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1.5 hover:text-brand-700">
                  <IconMail size={15} />
                  {client.email}
                </a>
              )}
              {client.phone && (
                <a href={`tel:${client.phone}`} className="inline-flex items-center gap-1.5 hover:text-brand-700">
                  <IconPhone size={15} />
                  {client.phone}
                </a>
              )}
              {site && (
                <a href={site} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 hover:text-brand-700">
                  <IconGlobe size={15} />
                  {client.website.replace(/^https?:\/\//, "")}
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Link href={`/contracts/new?client=${client.id}`} className="btn-secondary">
            <IconPlus size={18} />
            {l.newContract}
          </Link>
          <Link href={`/invoices/new?client=${client.id}`} className="btn-primary">
            <IconPlus size={18} />
            {t.invoices.newInvoice}
          </Link>
        </div>
      </div>

      <StatStrip
        items={[
          { label: l.totalSigned, value: signedValue },
          { label: l.billed, value: sumOf((i) => Number(i.total)) },
          { label: l.list.earned, value: sumOf(received) },
          { label: l.list.due, value: sumOf(balance), tone: late ? "alert" : undefined },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-6">
          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 font-display text-xl font-bold">{c.activity.title}</h2>
            <ActivityForm clientId={client.id} labels={c.activity} kinds={c.kinds} />
            <div className="mt-6">
              <ActivityFeed items={activity} kinds={c.kinds} locale={locale} empty={c.activity.empty} />
            </div>
          </section>

          <DocList title={l.invoices} empty={l.noInvoices}>
            {invoices.map((i) => {
              const s = invoiceState(i, today);
              return (
                <DocRow
                  key={i.id}
                  href={`/invoices/${i.id}`}
                  title={invoiceRef(i.number)}
                  sub={i.title}
                  amount={formatMoney(i.total, i.currency)}
                  note={isPartlyPaid(i) ? `${t.invoices.detail.left} ${formatMoney(balance(i), i.currency)}` : undefined}
                  badge={<InvoiceBadge state={s} label={t.invoices.state[s]} />}
                />
              );
            })}
          </DocList>

          <DocList title={l.proposals} empty={l.noProposals}>
            {proposals.map((p) => {
              const s = proposalState(p, today);
              return (
                <DocRow
                  key={p.id}
                  href={`/proposals/${p.id}`}
                  title={p.title}
                  amount={formatMoney(Number(p.total), p.currency)}
                  badge={<ProposalBadge state={s} label={t.proposals.state[s]} />}
                />
              );
            })}
          </DocList>

          <section>
            <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">{l.contracts}</h2>
            {contracts.length === 0 ? (
              <div className="card p-6 text-center text-sm text-slate-500">{l.noContracts}</div>
            ) : (
              <ContractTable contracts={contracts} t={t} locale={locale} hideClient />
            )}
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 font-display text-xl font-bold">{l.deals}</h2>
            {deals.length === 0 ? (
              <p className="mb-4 text-sm text-slate-500">{l.noDeals}</p>
            ) : (
              <ul className="mb-5 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {deals.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <span className="font-semibold">{d.title}</span>
                    <span className="flex items-center gap-3 text-sm">
                      <span className="font-semibold">{formatMoney(d.value, d.currency)}</span>
                      <StageBadge stage={d.stage} label={c.stages[d.stage]} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <details className="group">
              <summary className="btn-secondary cursor-pointer list-none px-4 py-2 text-sm [&::-webkit-details-marker]:hidden">
                <IconPlus size={16} />
                {c.pipeline.newDeal}
              </summary>
              <div className="mt-4">
                <DealForm t={c} clientId={client.id} />
              </div>
            </details>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 font-display text-lg font-bold">{c.tasks.title}</h2>
            <TaskForm labels={c.tasks} clientId={client.id} />
            {tasks.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100">
                {tasks.map((task) => (
                  <TaskItem key={task.id} task={task} today={today} locale={locale} labels={c.tasks} showClient={false} />
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="mb-4 font-display text-lg font-bold">{l.editInfo}</h2>
            <ClientForm t={c} client={client} />
            <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
              {l.since}: {new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(client.created_at))}
            </p>
          </section>

          <DeleteButton action={deleteClientRecord.bind(null, client.id)} label={l.deleteClient} confirmText={l.confirmDelete} />
        </div>
      </div>
    </div>
  );
}
