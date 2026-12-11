import type { Proposal, ProposalState } from "@/lib/types";
import { todayISO } from "@/lib/invoices";

/** The advance the client pays once the contract is signed. */
export function advanceAmount(total: number, percent: number): number {
  return Math.round(((Number(total) * percent) / 100) * 100) / 100;
}

/** Sent proposals stop being acceptable after valid_until. */
export function proposalState(p: Pick<Proposal, "status" | "valid_until">, today = todayISO()): ProposalState {
  if (p.status === "sent" && p.valid_until && p.valid_until < today) return "expired";
  return p.status;
}
