import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/crm-ui";
import { notFound } from "next/navigation";
import { deleteProposal } from "@/app/actions/proposals";
import { brandName } from "@/components/agreement";
import { DeleteButton } from "@/components/delete-button";
import { IconCheckCircle, IconFile, IconPen, IconReceipt, IconSend, IconSparkles } from "@/components/icons";
import { ProposalSendPanel, ProposalShare } from "@/components/proposal/proposal-actions";
import { ProposalBadge } from "@/components/proposal/proposal-badge";
import { DesignedProposal } from "@/components/proposal/designed-proposal";
import { ViewedNote } from "@/components/viewed-note";
import { getBranding } from "@/lib/branding";
import { countBlanks, type Doc } from "@/lib/doc/model";
import { formatDate, formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { dhakaDate, invoiceRef } from "@/lib/invoices";
import { advanceAmount, proposalState } from "@/lib/proposals";
import { siteUrl } from "@/lib/signing";
import { createClient } from "@/lib/supabase/server";
import type { ContractStatus, Proposal } from "@/lib/types";

export const metadata: Metadata = { title: "প্রপোজাল" };

type Step = { label: string; note: string; done: boolean; skipped?: boolean; href?: string; icon: typeof IconSend };

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, lang } = await getDict();
  const tp = t.proposals;
  const td = tp.detail;
  const supabase = await createClient();

  const { data: proposal } = await supabase.from("proposals").select("*").eq("id", id).maybeSingle<Proposal>();
  if (!proposal) notFound();

  const [branding, contractRes, invoiceRes] = await Promise.all([
    getBranding(supabase, proposal.owner_id),
    proposal.contract_id
      ? supabase.from("contracts").select("id, project_name, status, doc").eq("id", proposal.contract_id).maybeSingle()
      : Promise.resolve({ data: null }),
    proposal.invoice_id
      ? supabase.from("invoices").select("id, number, status").eq("id", proposal.invoice_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const contract = contractRes.data as { id: string; project_name: string; status: ContractStatus; doc: Doc | null } | null;
  const invoice = invoiceRes.data as { id: string; number: number; status: string } | null;

  const state = proposalState(proposal);
  const total = Number(proposal.total);
  const amount = formatMoney(total, proposal.currency);
  const advance = advanceAmount(total, proposal.advance_percent);
  const from = brandName(branding);
  const url = proposal.share_token ? `${siteUrl()}/p/${proposal.share_token}` : "";

  const blanks = proposal.status === "draft" ? countBlanks(proposal.doc) : 0;
  const contractBlanks = contract?.status === "draft" ? countBlanks(contract.doc) : 0;
  const count = (n: number) => n.toLocaleString(lang === "bn" ? "bn-BD" : "en-US");

  const steps: Step[] = [
    {
      label: td.stepProposal,
      note: tp.state[state],
      done: proposal.status === "accepted",
      icon: IconSend,
    },
    {
      label: td.stepContract,
      note: !contract ? td.noContract : contract.status === "signed" ? td.signed : contract.status === "sent" ? td.waitingSign : t.status.draft,
      done: contract?.status === "signed",
      skipped: !contract,
      href: contract ? `/contracts/${contract.id}` : undefined,
      icon: IconFile,
    },
    {
      label: td.stepInvoice,
      note:
        advance <= 0
          ? td.noAdvance
          : invoice
            ? `${invoiceRef(invoice.number)} · ${td.created}`
            : `${formatMoney(advance, proposal.currency)}${state === "declined" || state === "expired" ? "" : ` · ${td.waiting}`}`,
      done: Boolean(invoice),
      skipped: advance <= 0,
      href: invoice ? `/invoices/${invoice.id}` : undefined,
      icon: IconReceipt,
    },
  ];

  const message = `Hi ${proposal.client_name},\n\nHere is my proposal for "${proposal.title}" — ${amount}.${
    proposal.valid_until ? ` It is valid until ${formatDate(proposal.valid_until)}.` : ""
  }\nYou can read it and accept it here:\n${url}\n\nThank you!\n${from}`;

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <BackLink href="/proposals">{tp.title}</BackLink>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="display text-[1.75rem] leading-tight sm:text-[2rem]">{proposal.title}</h1>
          <ProposalBadge state={state} label={tp.state[state]} />
        </div>
        <p className="text-slate-600">
          {proposal.client_id ? (
            <Link href={`/clients/${proposal.client_id}`} className="font-medium hover:text-brand-700 hover:underline">
              {proposal.client_name}
            </Link>
          ) : (
            proposal.client_name
          )}{" "}
          · <span className="font-semibold text-ink">{amount}</span>
          {proposal.advance_percent > 0 && (
            <span className="text-slate-500">
              {" "}
              · {proposal.advance_percent}% = {formatMoney(advance, proposal.currency)}
            </span>
          )}
          {proposal.valid_until && (
            <span className="text-slate-500">
              {" "}
              · {tp.validUntil} {formatDate(proposal.valid_until)}
            </span>
          )}
        </p>
      </div>

      {/* Proposal → contract → advance invoice */}
      <ol aria-label={td.flow} className="grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => {
          const Icon = s.done ? IconCheckCircle : s.icon;
          const body = (
            <>
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                  s.done ? "bg-brand-700 text-white" : s.skipped ? "bg-slate-100 text-slate-400" : "bg-brand-50 text-brand-700"
                }`}
              >
                <Icon size={19} />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-slate-500">
                  {i + 1}. {s.label}
                </span>
                <span className={`block truncate text-sm font-semibold ${s.skipped ? "text-slate-400" : "text-ink"}`}>{s.note}</span>
              </span>
            </>
          );
          return (
            <li key={s.label}>
              {s.href ? (
                <Link href={s.href} className="card flex items-center gap-3 p-4 transition hover:border-brand-300">
                  {body}
                </Link>
              ) : (
                <div className="card flex items-center gap-3 p-4">{body}</div>
              )}
            </li>
          );
        })}
      </ol>

      {blanks > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="font-display font-bold text-amber-950">{td.blanksTitle.replace("{n}", count(blanks))}</p>
            <p className="mt-0.5 text-sm text-amber-900">{td.blanksHelp}</p>
          </div>
          <Link href={`/proposals/${proposal.id}/design`} className="btn-primary shrink-0 px-5 py-2.5 text-sm">
            <IconPen size={16} />
            {td.blanksFill}
          </Link>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="paper-fit">
          <DesignedProposal proposal={proposal} branding={branding} />
        </div>

        <aside className="space-y-5">
          {proposal.status === "draft" ? (
            <>
              <Link href={`/proposals/${proposal.id}/design`} className="btn-secondary w-full py-2.5 text-sm">
                <IconSparkles size={16} />
                {td.editDesign}
              </Link>
              {contract && (
                <Link
                  href={contract.status === "draft" ? `/contracts/${contract.id}/design` : `/contracts/${contract.id}`}
                  className="card flex items-center gap-3 p-4 text-sm font-medium transition hover:border-brand-300"
                >
                  <IconFile size={18} className="shrink-0 text-brand-700" />
                  <span className="min-w-0">
                    <span className="block text-xs text-slate-500">{td.contract}</span>
                    <span className="block truncate">{contract.status === "draft" ? td.reviewContract : td.openContract}</span>
                    {contractBlanks > 0 && <span className="block text-xs font-semibold text-amber-800">{td.contractBlanks.replace("{n}", count(contractBlanks))}</span>}
                  </span>
                </Link>
              )}
              <ProposalSendPanel
                id={proposal.id}
                signContract={contract?.status === "draft"}
                defaultName={branding.full_name}
                t={td}
                tc={t.capture}
              />
            </>
          ) : (
            <p className="rounded-xl bg-slate-100 px-3 py-2.5 text-xs text-slate-600">{td.lockedNote}</p>
          )}

          {state === "sent" && (
            <>
              <ProposalShare url={url} email={proposal.client_email} subject={`Proposal from ${from}: ${proposal.title}`} message={message} t={td} />
            </>
          )}

          {(state === "sent" || state === "expired") && <ViewedNote doc={proposal} t={t.views} />}

          {state === "expired" && <p className="card border-amber-200 bg-amber-50 text-sm text-amber-900">{td.expired}</p>}

          {proposal.status === "accepted" && (
            <div className="card space-y-2 border-brand-200 bg-brand-50/60">
              <p className="flex items-center gap-2 font-semibold text-brand-800">
                <IconCheckCircle size={20} />
                {td.acceptedBy} {proposal.responder_name}
              </p>
              {proposal.responded_at && <p className="text-sm text-brand-900">{formatDate(dhakaDate(proposal.responded_at))}</p>}
            </div>
          )}

          {proposal.status === "declined" && (
            <div className="card space-y-2 border-seal-100 bg-seal-50/60">
              <p className="font-semibold text-seal-700">{td.declined}</p>
              {proposal.decline_reason && (
                <p className="text-sm text-slate-700">
                  <b>{td.reason}:</b> {proposal.decline_reason}
                </p>
              )}
            </div>
          )}

          {proposal.status !== "accepted" && (
            <DeleteButton action={deleteProposal.bind(null, proposal.id)} label={td.delete} confirmText={td.confirmDelete} />
          )}
        </aside>
      </div>
    </div>
  );
}
