import { getBranding } from "@/lib/branding";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Contract, Signature } from "@/lib/types";

/** Looks a contract up by its client link token (service role, so it
 *  works without an account). Drafts are never exposed. */
export async function getSharedContract(token: string) {
  if (!token || token.length < 20) return null;
  const admin = createAdminClient();

  const { data: contract } = await admin
    .from("contracts")
    .select("*")
    .eq("share_token", token)
    .in("status", ["sent", "signed"])
    .maybeSingle<Contract>();
  if (!contract) return null;

  const [{ data: signatures }, branding] = await Promise.all([
    admin.from("signatures").select("*").eq("contract_id", contract.id).order("signed_at"),
    getBranding(admin, contract.owner_id),
  ]);

  const freelancerSig = (signatures as Signature[] | null)?.find((s) => s.party === "freelancer");
  return {
    contract,
    signatures: (signatures ?? []) as Signature[],
    branding,
    freelancerName: freelancerSig?.signer_name || branding.full_name || "",
  };
}
