import type { PlanRequest } from "@/lib/plan";
import { planText } from "@/lib/plan-text";

const TONE = { pending: "bg-amber-100 text-amber-900", approved: "bg-brand-100 text-brand-800", rejected: "bg-seal-50 text-seal-700" };

export function RequestBadge({ status }: { status: PlanRequest["status"] }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONE[status]}`}>{planText.request[status]}</span>;
}
