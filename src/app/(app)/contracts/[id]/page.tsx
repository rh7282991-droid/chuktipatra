import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/crm-ui";
import { notFound } from "next/navigation";
import { deleteContract } from "@/app/actions/contracts";
import { ContractEditor } from "@/components/contract-editor";
import { AgreementDocument } from "@/components/agreement";
import { DocView } from "@/components/doc/doc-view";
import { DeleteButton } from "@/components/delete-button";
import { ContractInvoices } from "@/components/invoice/contract-invoices";
import { IconCheckCircle, IconClock, IconDownload } from "@/components/icons";
import { SendPanel } from "@/components/send-panel";
import { ShareLink } from "@/components/share-link";
import { SignatureList } from "@/components/signature-list";
import { StatusBadge, StatusSteps } from "@/components/status-badge";
import { getBranding } from "@/lib/branding";
import { formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { signLink } from "@/lib/signing";
import { createClient } from "@/lib/supabase/server";
import type { Contract, Signature } from "@/lib/types";

export const metadata: Metadata = { title: "চুক্তি" };

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t } = await getDict();
  const supabase = await createClient();

  // RLS: returns nothing unless the signed-in user owns it.
  const { data: contract } = await supabase
    .from("contracts")
    .select("*")
    .eq("id", id)
    .maybeSingle<Contract>();
  if (!contract) notFound();

  const [{ data: sigRows }, branding, { data: invoiceRows }] = await Promise.all([
    supabase.from("signatures").select("*").eq("contract_id", id).order("signed_at"),
    getBranding(supabase, contract.owner_id),
    supabase
      .from("invoices")
      .select("id, number, title, total, paid_amount, discount, vat_percent, currency, status, due_date")
      .eq("contract_id", id)
      .order("number"),
  ]);
  const signatures = (sigRows ?? []) as Signature[];

  const c = t.contract;
  const link = contract.share_token ? signLink(contract.share_token) : null;
  const mailto = link
    ? `mailto:${encodeURIComponent(contract.client_email)}?subject=${encodeURIComponent(
        `${c.emailSubject}: ${contract.project_name}`,
      )}&body=${encodeURIComponent(
        `Hi ${contract.client_name},\n\nPlease review and sign our contract for "${contract.project_name}" here:\n${link}\n\nThank you!`,
      )}`
    : "";

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-5">
        <BackLink href="/contracts">{t.nav.contracts}</BackLink>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="display text-[1.75rem] leading-tight break-words sm:text-[2rem]">{contract.project_name}</h1>
              <StatusBadge status={contract.status} label={t.status[contract.status]} />
            </div>
            <p className="mt-2 text-slate-600">
              {contract.client_id ? (
                <Link href={`/clients/${contract.client_id}`} className="font-medium hover:text-brand-700 hover:underline">
                  {contract.client_name}
                </Link>
              ) : (
                contract.client_name
              )}{" "}
              · <span className="font-semibold text-ink">{formatMoney(contract.total_amount, contract.currency)}</span>
            </p>
          </div>
          <div className="card px-4 py-3">
            <StatusSteps status={contract.status} labels={t.status} />
          </div>
        </div>
      </div>

      {contract.status === "draft" && !contract.doc && !contract.llm_filled && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{c.llmFallback}</p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Document */}
        <div className="min-w-0">
          {contract.doc ? (
            <div className="space-y-4">
              {contract.status === "draft" && (
                <div className="card flex flex-wrap items-center justify-between gap-3 border-brand-200 bg-brand-50/60 p-4">
                  <p className="text-sm text-brand-900">{t.builder.designNote}</p>
                  <Link href={`/contracts/${contract.id}/design`} className="btn-primary px-5 py-2.5">
                    {t.builder.designBtn}
                  </Link>
                </div>
              )}
              <div className="paper-fit">
                <DocView
                  doc={contract.doc}
                  signatures={signatures}
                  names={{ left: branding.full_name, right: contract.client_name }}
                />
              </div>
            </div>
          ) : contract.status === "draft" ? (
            <ContractEditor contract={contract} branding={branding} t={c} />
          ) : (
            <AgreementDocument contract={contract} branding={branding} signatures={signatures} />
          )}
        </div>

        {/* Side panel */}
        <aside className="space-y-6">
          {contract.status === "draft" && (
            <>
              <SendPanel id={contract.id} defaultName={branding.full_name} t={c} tc={t.capture} />
              <DeleteButton
                action={deleteContract.bind(null, contract.id)}
                label={c.deleteDraft}
                confirmText={c.confirmDelete}
              />
            </>
          )}

          {contract.status === "sent" && link && (
            <div className="card space-y-4 border-amber-200">
              <div>
                <h2 className="font-display text-lg font-bold">{c.linkTitle}</h2>
                <p className="mt-1 text-sm text-slate-600">{c.linkHelp}</p>
              </div>
              <ShareLink url={link} mailto={mailto} labels={c} />
              <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-800">
                <IconClock size={18} />
                {c.waiting}
              </p>
            </div>
          )}

          {contract.status === "signed" && (
            <div className="card space-y-4 border-brand-200 bg-brand-50/60">
              <p className="flex items-start gap-2 font-medium text-brand-800">
                <IconCheckCircle size={22} className="shrink-0" />
                {c.signedDone}
              </p>
              <a href={`/contracts/${contract.id}/pdf`} className="btn-primary w-full py-3">
                <IconDownload size={18} />
                {c.downloadPdf}
              </a>
            </div>
          )}

          {contract.status === "signed" && (
            <ContractInvoices
              contractId={contract.id}
              total={Number(contract.total_amount)}
              currency={contract.currency}
              invoices={invoiceRows ?? []}
              t={t.invoices}
            />
          )}

          <SignatureList signatures={signatures} t={c} compact />
        </aside>
      </div>
    </div>
  );
}
