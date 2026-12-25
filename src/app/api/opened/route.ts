import { syncSoon } from "@/lib/connections";
import { findRow } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";

const TABLES = { proposal: "proposals", invoice: "invoices" } as const;

/** The client's browser reports that a shared link was opened (see TrackOpen). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { kind?: unknown; token?: unknown } | null;
  const kind = body?.kind;
  const token = body?.token;
  // The answer is the same whatever happens, so it says nothing about a token.
  const done = new Response(null, { status: 204 });
  if ((kind !== "proposal" && kind !== "invoice") || typeof token !== "string" || token.length < 20 || token.length > 200) return done;

  const hit = await findRow<{ id: string; owner_id: string; status: string }>(TABLES[kind], "share_token", token, "id, owner_id, status");
  if (!hit || hit.found.status === "draft") return done;
  const { db: admin, found: row } = hit;

  // The freelancer checking their own link is not the client.
  const user = await getUser();
  if (user?.id === row.owner_id) return done;

  const { error } = await admin.rpc("record_view", { p_kind: kind, p_id: row.id });
  if (error) {
    // Migration 0013 not run yet: keep at least the first open.
    console.error("record_view:", error.message);
    await admin.from(TABLES[kind]).update({ viewed_at: new Date().toISOString() }).eq("id", row.id).is("viewed_at", null);
  }
  syncSoon(admin, row.owner_id);
  return done;
}
