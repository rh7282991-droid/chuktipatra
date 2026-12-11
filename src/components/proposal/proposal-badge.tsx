import type { ProposalState } from "@/lib/types";

const tone: Record<ProposalState, string> = {
  draft: "bg-slate-100 text-slate-700 ring-slate-200",
  sent: "bg-sky-50 text-sky-800 ring-sky-200",
  accepted: "bg-brand-50 text-brand-800 ring-brand-200",
  declined: "bg-seal-50 text-seal-700 ring-seal-100",
  expired: "bg-amber-50 text-amber-800 ring-amber-200",
};
const dot: Record<ProposalState, string> = {
  draft: "bg-slate-400",
  sent: "bg-sky-500",
  accepted: "bg-brand-600",
  declined: "bg-seal-600",
  expired: "bg-amber-500",
};

export function ProposalBadge({ state, label }: { state: ProposalState; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${tone[state]}`}>
      <span className={`size-1.5 rounded-full ${dot[state]}`} />
      {label}
    </span>
  );
}
