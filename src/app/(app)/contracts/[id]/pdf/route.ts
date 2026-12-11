import { createClient } from "@/lib/supabase/server";
import { getBranding } from "@/lib/branding";
import { pdfResponse } from "@/lib/pdf/contract-pdf";
import type { Contract, Signature } from "@/lib/types";

export const runtime = "nodejs";

/** Freelancer's PDF download (RLS makes sure they own the contract). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: contract } = await supabase
    .from("contracts")
    .select("*")
    .eq("id", id)
    .eq("status", "signed")
    .maybeSingle<Contract>();
  if (!contract) return new Response("Not found", { status: 404 });

  const { data: signatures } = await supabase
    .from("signatures")
    .select("*")
    .eq("contract_id", id);

  const branding = await getBranding(supabase, contract.owner_id);
  return pdfResponse(contract, (signatures ?? []) as Signature[], branding);
}
