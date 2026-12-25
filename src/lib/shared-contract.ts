import { getBranding } from "@/lib/branding";
import { findRow } from "@/lib/supabase/admin";
import type { Contract, Signature } from "@/lib/types";

/** Looks a contract up by its client link token (service role, so it
 *  works without an account). Drafts are never exposed. */
export async function getSharedContract(token: string) {
  if (!token || token.length < 20) return null;
  const hit = await findRow<Contract>("contracts", "share_token", token);
  if (!hit || !["sent", "signed"].includes(hit.found.status)) return null;
  const { db: admin, found: contract } = hit;

  const [{ data: signatures }, branding] = await Promise.all([
    admin.from("signatures").select("*").eq("contract_id", contract.id).order("signed_at"),
    getBranding(admin, contract.owner_id),
  ]);

  const freelancerSig = (signatures as Signature[] | null)?.find((s) => s.party === "freelancer");
  return {
    db: admin,
    contract,
    signatures: (signatures ?? []) as Signature[],
    branding,
    freelancerName: freelancerSig?.signer_name || branding.full_name || "",
  };
}
