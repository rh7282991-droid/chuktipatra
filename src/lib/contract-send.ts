import type { SupabaseClient } from "@supabase/supabase-js";
import { logActivity } from "@/lib/crm";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashContent, newShareToken, requestFingerprint, signableContent } from "@/lib/signing";
import type { Contract } from "@/lib/types";

/**
 * The freelancer signs a draft contract and it becomes "sent" with a fresh
 * client link. Returns the share token, or null if it could not be saved.
 */
export async function signAndSendContract(
  supabase: SupabaseClient,
  user: { id: string; email?: string | null },
  contract: Contract,
  signerName: string,
  signatureImage: string,
): Promise<string | null> {
  const { ip, userAgent } = await requestFingerprint();
  const admin = createAdminClient();

  const { error: sigError } = await admin.from("signatures").upsert(
    {
      contract_id: contract.id,
      party: "freelancer",
      signer_name: signerName,
      signer_email: user.email ?? null,
      ip_address: ip,
      user_agent: userAgent,
      content_hash: hashContent(signableContent(contract)),
      signature_image: signatureImage,
      signed_at: new Date().toISOString(),
    },
    { onConflict: "contract_id,party" },
  );
  if (sigError) {
    console.error(sigError);
    return null;
  }

  const token = newShareToken();
  const { data, error } = await supabase
    .from("contracts")
    .update({ status: "sent", share_token: token, sent_at: new Date().toISOString() })
    .eq("id", contract.id)
    .eq("status", "draft")
    .select("id");
  if (error || !data?.length) {
    if (error) console.error(error);
    return null;
  }

  await logActivity(supabase, user.id, contract.client_id, "contract", `Contract sent for signature: ${contract.project_name}`);
  return token;
}
