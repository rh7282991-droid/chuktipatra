import { requireAdmin } from "@/lib/admin";
import { findRow } from "@/lib/supabase/admin";

/** The screenshot a customer sent with a payment, as a picture. Admins only. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const hit = await findRow<{ screenshot: string | null }>("plan_requests", "id", (await params).id, "screenshot");
  const m = /^data:(image\/(?:png|jpeg));base64,(.+)$/.exec(hit?.found.screenshot ?? "");
  if (!m) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), { headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=3600" } });
}
