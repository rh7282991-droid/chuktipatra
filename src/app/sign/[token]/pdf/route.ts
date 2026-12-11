import { pdfResponse } from "@/lib/pdf/contract-pdf";
import { getSharedContract } from "@/lib/shared-contract";

export const runtime = "nodejs";

/** Client's PDF download from the signing link (only once signed). */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await getSharedContract(token);
  if (!shared || shared.contract.status !== "signed") {
    return new Response("Not found", { status: 404 });
  }
  return pdfResponse(shared.contract, shared.signatures, shared.branding);
}
