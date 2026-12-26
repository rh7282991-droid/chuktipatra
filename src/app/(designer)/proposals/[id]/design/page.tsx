import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DocBuilder } from "@/components/doc/builder";
import { getBranding } from "@/lib/branding";
import { proposalData } from "@/lib/doc/proposal-fields";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Proposal } from "@/lib/types";
import { NO_INDEX } from "@/lib/seo";

export const metadata: Metadata = { title: "প্রপোজালের ডিজাইন", robots: NO_INDEX };

/** Full-width proposal designer (drafts only: a sent proposal is what the client reads). */
export default async function ProposalDesignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, lang } = await getDict();
  const supabase = await createClient();
  const { data: proposal } = await supabase.from("proposals").select("*").eq("id", id).maybeSingle<Proposal>();
  if (!proposal) notFound();
  if (proposal.status !== "draft") redirect(`/proposals/${id}`);

  const branding = await getBranding(supabase, proposal.owner_id);

  return (
    <DocBuilder
      id={proposal.id}
      kind="proposal"
      title={proposal.title}
      initialDoc={proposal.doc}
      logo={branding.logo}
      names={{ left: "", right: "" }}
      data={proposalData(proposal, branding)}
      backHref={`/proposals/${proposal.id}`}
      lang={lang}
      t={t.builder}
    />
  );
}
