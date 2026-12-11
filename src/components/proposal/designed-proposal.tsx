import { DocView } from "@/components/doc/doc-view";
import { proposalData } from "@/lib/doc/proposal-fields";
import type { Branding, Proposal } from "@/lib/types";

/** A proposal's design, filled in with its real details. */
export function DesignedProposal({ proposal, branding }: { proposal: Proposal; branding: Branding }) {
  return (
    <DocView
      doc={proposal.doc}
      names={{ left: "", right: "" }}
      data={proposalData(proposal, branding)}
      className="overflow-x-auto rounded-2xl shadow-paper ring-1 ring-slate-200 print:overflow-visible print:rounded-none print:shadow-none print:ring-0"
    />
  );
}
